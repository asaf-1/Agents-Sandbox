// The [RESULT] block's test tools.
import {
  expect,
  expected,
  fact,
  test,
} from "../../framework/fixtures/resultBlock";
// A small app under a copy of the bank's rules, and kubectl.
import { GitopsApp, kubectl } from "../../framework/helpers/gitopsApp";
// A name nobody else has.
import { uniqueRunKey } from "../../framework/helpers/testData";

// What the bank's ArgoCD project refuses (gitops/project.yaml, Part 8 of
// md/plans/kubernetes-gitops-argocd-plan.md): a wrong line in an Application, or an
// object the bank does not have, never reaches a cluster.
//
// Run with `npm run k8s:gitops:test` while the cluster from `npm run k8s:tf:up` is up.

// Asks ArgoCD for an Application in the bank's own project and returns its answer. The
// Application has a name of its own, is refused before anything is read or deployed,
// and is removed.
function askFor(change: { repoURL?: string; namespace?: string }): string {
  const name = uniqueRunKey("gitops-refused");
  const place = [name, "-n", "argocd"];
  kubectl(
    ["create", "-f", "-"],
    JSON.stringify({
      apiVersion: "argoproj.io/v1alpha1",
      kind: "Application",
      metadata: { name, namespace: "argocd" },
      spec: {
        project: "sandbox-bank",
        source: {
          repoURL:
            change.repoURL ?? "https://github.com/asaf-1/Agents-Sandbox.git",
          targetRevision: "main",
          path: "gitops/bank",
        },
        destination: {
          server: "https://kubernetes.default.svc",
          namespace: change.namespace ?? "agents-playground",
        },
      },
    }),
  );
  try {
    kubectl([
      ...["wait", "application", ...place, "--timeout=60s"],
      "--for=jsonpath={.status.conditions[0].type}=InvalidSpecError",
    ]);
    return JSON.parse(kubectl(["get", "application", ...place, "-o", "json"]))
      .status.conditions[0].message;
  } finally {
    kubectl(["delete", "application", ...place, "--ignore-not-found"]);
  }
}

test.describe("The bank's project refuses what is not the bank's", () => {
  // The two lines someone could change in an Application.
  test("another repository, and another namespace, are refused", () => {
    expected(
      "an Application in the bank's project that names another repository, or the cluster's own namespace, is refused with the reason, and deploys nothing",
    );
    const repository = askFor({ repoURL: "https://example.test/other.git" });
    fact("another repository", repository);
    expect(repository, "another repository").toContain("is not permitted");

    const namespace = askFor({ namespace: "kube-system" });
    fact("another namespace", namespace);
    expect(namespace, "another namespace").toMatch(
      /do not match any of the allowed destinations/,
    );
  });

  // A secret everyone can read, committed by mistake.
  test("a plain Secret in Git is refused", () => {
    expected(
      "a commit that adds a plain Secret is not deployed: ArgoCD names the kind it refuses, no Secret is made, and the app goes on",
    );
    const app = new GitopsApp();
    fact("app", app.name);
    try {
      app.start({ web: app.deployment() });
      const commit = app.commit("a secret by mistake", {
        password: {
          apiVersion: "v1",
          kind: "Secret",
          metadata: { name: "password" },
          stringData: { value: "not-a-real-one" },
        },
      });
      app.lookAtGit();
      app.waitForArgo("status.operationState.syncResult.revision", commit);
      app.waitForArgo(
        "status.operationState.syncResult.resources[0].status",
        "SyncFailed",
      );
      const refused = app.argo().status.operationState.syncResult.resources[0];
      fact("refused", `${refused.kind}: ${refused.message}`);
      expect(refused.kind, "the Secret").toBe("Secret");
      expect(refused.message, "and why").toContain("not permitted in project");
      expect(
        () => app.get("secret/password"),
        "nothing was made in the cluster",
      ).toThrow(/not found/i);
      app.waitFor("deployment/web", "condition=Available");
    } finally {
      app.remove();
    }
  });
});
