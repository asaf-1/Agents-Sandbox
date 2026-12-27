// The [RESULT] block's test tools.
import {
  test as base,
  expect,
  expected,
  fact,
} from "../../framework/fixtures/resultBlock";
// A small app of the test's own, in a Git of its own, deployed by the cluster's
// ArgoCD under the bank's sync policy.
import {
  type Cluster,
  GitopsApp,
  bankSyncPolicy,
  stagingIsUp,
} from "../../framework/helpers/gitopsApp";

// Git decides what runs in the cluster (md/plans/kubernetes-gitops-argocd-plan.md,
// Part 7): what someone changes or deletes by hand is put back, what is deleted in
// Git is deleted in the cluster, and there is a way back from a bad version.
//
// Run with `npm run k8s:gitops:test` while the cluster from `npm run k8s:tf:up` is
// up. Local only (config/playwright.gitops.config.ts says why). The bank in that
// cluster is only read, never changed.

const test = base.extend<{ app: GitopsApp; cluster: Cluster }>({
  // The cluster the test's app goes to: the first one unless a test says otherwise.
  cluster: ["development", { option: true }],
  // Each test's own app, removed at the end however the test went.
  app: async ({ cluster }, use) => {
    const app = new GitopsApp(cluster);
    fact("app", app.name);
    try {
      await use(app);
    } finally {
      app.remove();
    }
  },
});

test.describe("Git decides what runs in the cluster", () => {
  // The three switches these tests are about, on the bank itself. The tests below
  // copy the bank's policy, so with one off they would wait for nothing.
  test.beforeAll(() => {
    expect(
      bankSyncPolicy().automated,
      "the bank in this cluster is synced by itself, with prune and self-heal on (if not: npm run k8s:tf:up)",
    ).toEqual({ prune: true, selfHeal: true });
  });

  // Self-heal: someone scales the app, or edits one of its labels.
  test("a change made by hand in the cluster is put back", ({ app }) => {
    expected(
      "3 copies and another label, set by hand, become 1 copy and Git's label again, with no new commit",
    );
    const commit = app.start({ web: app.deployment() });
    const before = app.get("deployment/web");

    app.changeByHand("deployment/web", {
      metadata: { labels: { tier: "by-hand" } },
      spec: { replicas: 3 },
    });
    app.waitFor("deployment/web", "jsonpath={.spec.replicas}=1");
    app.waitFor("deployment/web", "jsonpath={.metadata.labels.tier}=from-git");
    app.waitUntilRuns(commit);

    // The same object, changed by hand once and put back once or more.
    const after = app.get("deployment/web");
    fact("changes to it", after.metadata.generation);
    expect(after.metadata.uid, "put back, not made again").toBe(
      before.metadata.uid,
    );
    expect(
      after.metadata.generation,
      "the hand's change arrived, and then ArgoCD's",
    ).toBeGreaterThanOrEqual(before.metadata.generation + 2);
    expect(
      app.argo().status.operationState.operation.initiatedBy,
      "ArgoCD did it by itself",
    ).toEqual({ automated: true });
  });

  // Self-heal again: someone deletes the whole app.
  test("something deleted in the cluster comes back", ({ app }) => {
    expected(
      "the Deployment and a ConfigMap, deleted by hand, are made again from Git and work",
    );
    const files = {
      web: app.deployment(),
      settings: app.configMap("settings"),
    };
    const commit = app.start(files);

    for (const what of ["deployment/web", "configmap/settings"]) {
      const before = app.get(what).metadata.uid;
      app.deleteByHand(what);
      app.waitFor(what, "create");
      const after = app.get(what).metadata.uid;
      fact(what, `${before} -> ${after}`);
      expect(after, `${what} is a new one`).not.toBe(before);
    }
    app.waitFor("deployment/web", "condition=Available");
    app.waitUntilRuns(commit);
  });

  // Prune: a file leaves Git.
  test("what is deleted in Git is deleted in the cluster", ({ app }) => {
    expected(
      "the ConfigMap whose file left Git is gone; the one whose file stayed is the same one; what Git never had is left alone",
    );
    app.start({
      web: app.deployment(),
      stays: app.configMap("stays"),
      leaves: app.configMap("leaves"),
    });
    const stays = app.get("configmap/stays").metadata.uid;

    // Something nobody put in Git, as the bank's test Jobs are.
    app.makeByHand(app.configMap("by-hand"));

    const commit = app.commit("one file less", { leaves: null });
    app.lookAtGit();
    app.waitFor("configmap/leaves", "delete");
    app.waitUntilRuns(commit);

    fact("commit", commit);
    expect(app.get("configmap/stays").metadata.uid, "the other stays").toBe(
      stays,
    );
    expect(
      app.get("configmap/by-hand").metadata.name,
      "prune takes only what came from Git",
    ).toBe("by-hand");
  });

  // Rollback: a version that does not start, ArgoCD's one step back, and then the
  // real fix, in Git.
  test("a bad version: one step back in ArgoCD, and then Git decides again", ({
    app,
  }) => {
    expected(
      "a version that does not start is Degraded; Rollback is refused while ArgoCD syncs by itself; with that off, one step back works; back on, the cluster is what Git says",
    );
    const good = app.start({ web: app.deployment() });
    const goodId = app.argo().status.history.at(-1).id;
    const image = () =>
      app.get("deployment/web").spec.template.spec.containers[0].image;

    const bad = app.commit("a version that does not start", {
      web: app.deployment("gitops-test/no-such-image:1"),
    });
    app.lookAtGit();
    app.waitForArgo("status.sync.revision", bad);
    app.waitForArgo("status.health.status", "Degraded");
    fact("good version", good);
    fact("bad version", bad);

    // ArgoCD would only deploy the bad version again, so it says no.
    expect(
      () => app.argocd("app", "rollback", app.name, String(goodId)),
      "no Rollback while ArgoCD syncs by itself",
    ).toThrow(/auto-sync is enabled/);

    // What the Rollback button does: syncing by itself goes off, then one step back.
    app.changeArgo({ spec: { syncPolicy: { automated: null } } });
    app.argocd("app", "rollback", app.name, String(goodId));
    app.waitForArgo("status.health.status", "Healthy");
    expect(image(), "the good version runs").toBe(app.goodImage);
    app.waitForArgo("status.sync.status", "OutOfSync");

    // The bank's way back: the good version again, as a new commit, and ArgoCD
    // syncs by itself again.
    const fixed = app.commit("back to the version that works", {
      web: app.deployment(),
    });
    app.changeArgo({ spec: { syncPolicy: bankSyncPolicy() } });
    app.lookAtGit();
    app.waitUntilRuns(fixed);
    fact("fixed in Git", fixed);
    expect(image(), "Git and the cluster say the same").toBe(app.goodImage);
  });
});

// One ArgoCD, two clusters: the second one is k3s, another kind of Kubernetes
// (k3d/staging.yaml), and ArgoCD reaches it over the network.
test.describe("Git decides in the second cluster too", () => {
  test.use({ cluster: "staging" });
  test.skip(
    () => !stagingIsUp(),
    "the second cluster is not up: npm run k8s:staging:up",
  );

  test("a change and a deletion by hand in staging are put back", ({ app }) => {
    expected(
      "in the second cluster 3 copies become 1 again, and a deleted Deployment is made again and works",
    );
    const commit = app.start({ web: app.deployment() });
    app.changeByHand("deployment/web", { spec: { replicas: 3 } });
    app.waitFor("deployment/web", "jsonpath={.spec.replicas}=1");

    const before = app.get("deployment/web").metadata.uid;
    app.deleteByHand("deployment/web");
    app.waitFor("deployment/web", "create");
    const after = app.get("deployment/web").metadata.uid;
    fact("deployment", `${before} -> ${after}`);
    expect(after, "a new one").not.toBe(before);
    app.waitFor("deployment/web", "condition=Available");
    app.waitUntilRuns(commit);
    expect(
      app.argo().spec.destination.server,
      "it runs in the second cluster",
    ).toContain("staging");
  });
});
