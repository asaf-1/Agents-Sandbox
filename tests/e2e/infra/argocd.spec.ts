// Running kubectl, which has Kustomize in it.
import { spawnSync } from "node:child_process";
// A file's fingerprint, and reading files.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The sign-in helper's decisions, as plain values and functions.
import {
  FRONT_DOOR_PORT,
  NAMESPACE,
  URL,
  clipboardCommand,
  clusterArgs,
} from "../../../scripts/k8s-argocd.js";
// Reading and writing the one line that names the bank's version.
import { versionIn, withVersion } from "../../../scripts/bank-version.js";
// The fingerprints that restart the pods when only a setting or the secret changes.
import {
  SOURCES,
  checksum,
  withChecksums,
} from "../../../scripts/gitops-checksums.js";

// The guard on ArgoCD in the local cluster (2026-12-26): the vendored manifest
// is the release it says it is, the GitHub canary never installs it, and its
// first password is never printed. Since Part 2 also: ArgoCD deploys the bank
// from this repository's main branch, and no secret is in Git. It only reads
// files: no cluster, no Docker, no network.

test.describe("ArgoCD in the kind cluster (guard)", () => {
  // argocd/install.yaml is upstream's file. Its fingerprint and version are in
  // argocd/VERSION.md, so an edit by hand or a half-done update shows here.
  test("the vendored manifest is exactly the release its notes name", () => {
    expected(
      "install.yaml's SHA256 is the one in VERSION.md, and every ArgoCD image in it is that version",
    );
    const notes = readFileSync("argocd/VERSION.md", "utf8");
    const manifest = readFileSync("argocd/install.yaml");
    const version = notes.match(/\| Version\s+\| `(v\d+\.\d+\.\d+)`/)?.[1];
    const recorded = notes.match(/\| SHA256\s+\| `([0-9a-f]{64})`/)?.[1];
    const actual = createHash("sha256").update(manifest).digest("hex");
    fact("version", version ?? "none");
    fact("SHA256", actual);

    expect(version, "VERSION.md names a version").toBeTruthy();
    expect(actual, "the file is the one VERSION.md records").toBe(recorded);

    // Every image line of ArgoCD itself carries that version.
    const images = [
      ...manifest
        .toString("utf8")
        .matchAll(/image: quay\.io\/argoproj\/argocd:(\S+)/g),
    ].map((m) => m[1]);
    fact("ArgoCD images", images.length);
    expect(images.length, "the manifest runs ArgoCD").toBeGreaterThan(0);
    expect([...new Set(images)], "one version everywhere").toEqual([version]);
  });

  // The canary runs the same terraform/ after every merge, and ArgoCD makes each run
  // longer. Until its minutes are known and Asaf says yes, a merge goes on without it:
  // only the PC's command and a canary started by hand switch it on.
  test("a merge never installs it: only npm run k8s:tf:up and a canary started by hand do", () => {
    expected(
      "var.argocd is false by default; the canary's switch and the bots' canary say terraform; the one workflow that names ArgoCD uses it only when that run asked for it",
    );
    const variable = readFileSync("terraform/variables.tf", "utf8").match(
      /variable "argocd" \{[\s\S]*?\n\}/,
    )?.[0];
    expect(variable, "the switch's default is off").toMatch(
      /^\s*default\s*=\s*false$/m,
    );
    expect(
      readFileSync("scripts/k8s-tf.js", "utf8"),
      "the PC's command switches it on",
    ).toContain("-var argocd=true");

    // What a merge follows, and what the bots' canary asks for.
    const { provisioner } = JSON.parse(
      readFileSync("pipeline.config.json", "utf8"),
    ).kubernetes;
    fact("a merge uses", provisioner);
    expect(provisioner, "a merge builds the cluster without it").toBe(
      "terraform",
    );

    const folder = ".github/workflows";
    const read = (file: string) => readFileSync(`${folder}/${file}`, "utf8");
    const naming = readdirSync(folder).filter((file) =>
      /argocd/i.test(read(file)),
    );
    fact("workflows that name ArgoCD", naming.join(", ") || "none");
    expect(naming, "one workflow knows it").toEqual(["k8s-canary.yml"]);

    // Every step that switches it on runs only when the run chose it.
    const steps = read("k8s-canary.yml").split(/^ {6}- name: /m);
    const using = steps.filter((step) => step.includes("argocd=true"));
    expect(using.length, "one step installs it").toBe(1);
    expect(using[0], "only when chosen").toContain(
      "steps.policy.outputs.provisioner == 'argocd'",
    );
  });

  // The canary tests the commit that was merged, and Git's line names an older one.
  test("the canary through ArgoCD tests its own commit, without the private key", () => {
    expected(
      "it hands Terraform the commit, checks that ArgoCD deployed exactly that one with its two images, and no workflow names the key that opens the sealed secret",
    );
    const canary = readFileSync(".github/workflows/k8s-canary.yml", "utf8");
    expect(canary, "this commit").toContain(
      '-var argocd=true -var "argocd_commit=$CANARY_SHA"',
    );
    for (const image of ["sandbox-bank", "sandbox-insights"]) {
      expect(canary, `${image}, built from it`).toContain(
        `"ghcr.io/asaf-1/${image}:$CANARY_SHA"`,
      );
    }
    expect(canary, "green means this commit").toContain(
      '[ "$deployed" = "$CANARY_SHA" ]',
    );
    const folder = ".github/workflows";
    const withKey = readdirSync(folder).filter((file) =>
      /sealing-key|recovery-private-key/.test(
        readFileSync(`${folder}/${file}`, "utf8"),
      ),
    );
    expect(withKey, "the key stays on the owner's machine").toEqual([]);
  });

  // The one object that tells ArgoCD what to deploy: this repository, main, the
  // folder that names the version.
  test("ArgoCD deploys the bank from this repository's main branch", () => {
    expected(
      "gitops/application.yaml: this repository over https with no sign-in, main, gitops/bank, into agents-playground, synced by itself",
    );
    const application = readFileSync("gitops/application.yaml", "utf8");
    const value = (key: string) =>
      application.match(new RegExp(`^\\s*${key}:\\s*(\\S+)\\s*$`, "m"))?.[1];
    fact("repository", value("repoURL") ?? "none");
    fact("branch", value("targetRevision") ?? "none");
    fact("folder", value("path") ?? "none");

    expect(value("kind"), "it is an Application").toBe("Application");
    expect(value("repoURL"), "this repository, nothing secret in it").toBe(
      "https://github.com/asaf-1/Agents-Sandbox.git",
    );
    expect(value("targetRevision"), "main, what was merged").toBe("main");
    expect(value("path"), "the folder that names the version").toBe(
      "gitops/bank",
    );
    expect(application, "it deploys into the bank's namespace").toMatch(
      /^\s{4}namespace: agents-playground$/m,
    );
    expect(application, "a merge reaches the cluster by itself").toMatch(
      /^ {2}syncPolicy:\n {4}automated:$/m,
    );
  });

  // Part 7: what is changed by hand is put back, what leaves Git leaves the
  // cluster. The one thing that must never happen is an empty Git emptying it.
  test("Git decides in both directions, and an empty Git deletes nothing", () => {
    expected(
      "gitops/application.yaml: prune and selfHeal are on, allowEmpty is not there",
    );
    const application = readFileSync("gitops/application.yaml", "utf8");
    const automated =
      application.match(/^ {4}automated:\n((?: {6}.*\n)+)/m)?.[1] ?? "";
    const switches = automated.split("\n").map((line) => line.trim());
    fact("switches", switches.filter(Boolean));
    expect(switches, "what leaves Git leaves the cluster").toContain(
      "prune: true",
    );
    expect(switches, "a change by hand is put back").toContain(
      "selfHeal: true",
    );
    expect(automated, "ArgoCD refuses to delete everything").not.toContain(
      "allowEmpty",
    );
  });

  // Those tests need a cluster with ArgoCD in it, which nothing on GitHub starts.
  test("the tests that prove it run on this PC only", () => {
    expected(
      "npm run k8s:gitops:test uses a config of its own, its tests are outside tests/e2e, and no workflow runs it",
    );
    const command = JSON.parse(readFileSync("package.json", "utf8")).scripts[
      "k8s:gitops:test"
    ];
    fact("command", command);
    expect(command, "its own config").toBe(
      "playwright test -c config/playwright.gitops.config.ts",
    );
    expect(
      readFileSync("config/playwright.gitops.config.ts", "utf8"),
      "its own folder, which the normal suite does not read",
    ).toContain('"tests/gitops"');
    const folder = ".github/workflows";
    const naming = readdirSync(folder).filter((file) =>
      /k8s:gitops|playwright\.gitops|tests\/gitops/.test(
        readFileSync(`${folder}/${file}`, "utf8"),
      ),
    );
    expect(naming, "no workflow runs it").toEqual([]);
  });

  // What ArgoCD does first with these folders, done here before a merge: a wrong line
  // would otherwise show only in a cluster. kubectl is on this PC and on the pull
  // request's machine; the container of the daily run has none.
  test("ArgoCD can build both folders, and the project allows everything in them", () => {
    test.skip(
      spawnSync("kubectl", ["version", "--client"]).status !== 0,
      "kubectl is not on this machine",
    );
    expected(
      "gitops/bank and gitops/staging build; every object is of a kind the project allows and in the bank's namespace; each has the bank and Insights in the version its line names",
    );
    const project = readFileSync("gitops/project.yaml", "utf8");
    const allowed = [...project.matchAll(/^ {6}kind: (\S+)$/gm)].map(
      (match) => match[1],
    );
    for (const folder of ["gitops/bank", "gitops/staging"]) {
      const built = spawnSync(
        "kubectl",
        ["kustomize", "--load-restrictor", "LoadRestrictionsNone", folder],
        { encoding: "utf8" },
      );
      expect(built.stderr, `${folder} builds`).toBe("");
      expect(built.status, `${folder} builds`).toBe(0);

      const objects = built.stdout.split(/^---$/m).map((text) => ({
        kind: text.match(/^kind: (\S+)$/m)?.[1] ?? "none",
        namespace: text.match(/^ {2}namespace: (\S+)$/m)?.[1],
      }));
      fact(
        folder,
        objects.map((object) => object.kind),
      );
      for (const { kind, namespace } of objects) {
        expect(allowed, `${folder}: the project allows a ${kind}`).toContain(
          kind,
        );
        if (kind !== "Namespace") {
          expect(namespace, `${folder}: where the ${kind} goes`).toBe(
            "agents-playground",
          );
        }
      }

      const version = versionIn(
        readFileSync(`${folder}/kustomization.yaml`, "utf8"),
      );
      expect(
        [...built.stdout.matchAll(/^\s*(?:- )?image: (\S+)$/gm)]
          .map((match) => match[1])
          .sort(),
        `${folder}: both images, in the version its line names`,
      ).toEqual([
        `ghcr.io/asaf-1/sandbox-bank:${version}`,
        `ghcr.io/asaf-1/sandbox-insights:${version}`,
      ]);
    }
  });

  // Kustomize takes no wildcard: a manifest added to k8s/ and not to this list
  // would reach every cluster but ArgoCD's.
  test("ArgoCD gets every manifest in k8s/, and one line names the version of both images", () => {
    expected(
      "gitops/bank/kustomization.yaml lists exactly k8s/*.yaml; one full commit id, used by the bank and by Insights; the images come from GitHub's store and are downloaded once",
    );
    const text = readFileSync("gitops/bank/kustomization.yaml", "utf8");
    const listed = [...text.matchAll(/^ {2}- \.\.\/\.\.\/(k8s\/\S+)$/gm)].map(
      (m) => m[1],
    );
    const present = readdirSync("k8s")
      .filter((file) => file.endsWith(".yaml"))
      .map((file) => `k8s/${file}`);
    fact("manifests", listed.length);
    fact("version", versionIn(text) ?? "none");
    expect(listed, "every manifest, in the folder's own order").toEqual(
      present.sort(),
    );

    // One place to change, one place to read.
    expect(versionIn(text), "a full commit id").toMatch(/^[0-9a-f]{40}$/);
    expect(
      text.match(/^\s*newTag: .*$/gm)?.map((line) => line.trim()),
      "the bank names the version, Insights repeats it",
    ).toEqual([`newTag: &version "${versionIn(text)}"`, "newTag: *version"]);
    expect(
      text.match(/newName: (\S+)/g),
      "the images publish-bank-images.yml saves",
    ).toEqual([
      "newName: ghcr.io/asaf-1/sandbox-bank",
      "newName: ghcr.io/asaf-1/sandbox-insights",
    ]);
    expect(text, "k8s/ says Never; the node has to download these").toMatch(
      /imagePullPolicy\s+value: IfNotPresent/,
    );
  });

  // npm run k8s:version writes that line, for a newer version or an older one.
  test("changing the version changes one line, and only to a full commit id", () => {
    expected(
      "withVersion() swaps the id, in quotes, and leaves every other line; a short id, a tag like latest, and a file without the line are refused",
    );
    const text = readFileSync("gitops/bank/kustomization.yaml", "utf8");
    // Only digits: without its quotes ArgoCD reads it as a number and refuses the
    // file (found in the rehearsal, 2026-12-26).
    const other = "0123456789012345678901234567890123456789";
    const changed = withVersion(text, other);
    const lines = text.split("\n");
    const different = changed
      .split("\n")
      .filter((line, index) => line !== lines[index]);
    fact("lines changed", different.length);
    expect(versionIn(changed), "the new version").toBe(other);
    expect(different, "one line").toEqual([`    newTag: &version "${other}"`]);
    expect(
      withVersion(changed, versionIn(text) as string),
      "going back gives the same file",
    ).toBe(text);

    for (const wrong of ["4b67087", "latest", "", `${other}0`]) {
      expect(() => withVersion(text, wrong), `"${wrong}" is refused`).toThrow(
        "Not a full commit id",
      );
    }
    expect(
      () => withVersion("images: []\n", other),
      "a file without the line is refused",
    ).toThrow("has no");
  });

  // The pods read both once, when they start. Without a fingerprint ArgoCD would say
  // Synced while the bank goes on with the old values.
  test("a changed setting or secret restarts the pods that read it", () => {
    expected(
      "the bank carries the fingerprint of the ConfigMap and of the sealed secret, Insights that of the secret, each its file's own; a changed file changes only its own; the commit hook keeps them",
    );
    const text = readFileSync("gitops/bank/kustomization.yaml", "utf8");
    const read = (file: string) => readFileSync(file, "utf8");
    // Whoever changed the file outside the hook gets the command to run.
    expect(
      withChecksums(text, read),
      "the fingerprints are the files' own (if not: npm run k8s:checksums)",
    ).toBe(text);

    const patch = (name: string) =>
      text.match(
        new RegExp(
          `name: ${name}\\n {4}patch: \\|-\\n[\\s\\S]*?(?=\\n {2}-|$)`,
        ),
      )?.[0] ?? "";
    const names = Object.keys(SOURCES);
    fact("fingerprints", names);
    for (const name of names) {
      expect(patch("agents-playground"), `the bank carries ${name}`).toMatch(
        new RegExp(`${name}: "[0-9a-f]{40}"`),
      );
    }
    expect(patch("sandbox-insights"), "Insights reads the secret").toMatch(
      /secret-checksum: "[0-9a-f]{40}"/,
    );
    expect(
      patch("sandbox-insights"),
      "Insights reads no ConfigMap, so a setting does not restart it",
    ).not.toContain("config-checksum");

    // One setting changed: the bank's config fingerprint and nothing else.
    const changed = withChecksums(text, (file: string) =>
      file === "k8s/10-configmap.yaml"
        ? read(file).replace(
            'BANK_LOGIN_MAX_FAILURES: "5"',
            'BANK_LOGIN_MAX_FAILURES: "3"',
          )
        : read(file),
    );
    const lines = text.split("\n");
    const different = changed
      .split("\n")
      .filter((line, index) => line !== lines[index]);
    expect(different.length, "one line").toBe(1);
    expect(different[0], "the config's").toContain("config-checksum");
    expect(checksum("a\r\nb\n"), "Windows line ends don't count").toBe(
      checksum("a\nb\n"),
    );
    expect(
      read(".githooks/pre-commit"),
      "the commit hook brings them up to date",
    ).toContain("node scripts/gitops-checksums.js");
    expect(
      read("scripts/seal-secret.js"),
      "and so does sealing a new secret",
    ).toContain("updateChecksums();");
  });

  // Kubernetes waits 10 minutes before it calls a version failed.
  test("a version that does not start is called failed after 3 minutes", () => {
    expected(
      "progressDeadlineSeconds 180 on the bank and on Insights, longer than the bank's own minute to start",
    );
    const text = readFileSync("gitops/bank/kustomization.yaml", "utf8");
    expect(
      text.match(/progressDeadlineSeconds: \d+/g),
      "both Deployments",
    ).toEqual(["progressDeadlineSeconds: 180", "progressDeadlineSeconds: 180"]);
  });

  // ArgoCD applies what is in Git, and this repository is public: a Secret in
  // these folders would be a secret everyone can read.
  test("no Secret is written in the folders ArgoCD deploys", () => {
    expected(
      "no file in k8s/, gitops/, gitops/bank/, gitops/staging/, sealed-secrets/ or argocd/'s own files is a plain Secret",
    );
    const files = [
      "k8s",
      "gitops",
      "gitops/bank",
      "gitops/staging",
      "argocd",
      "sealed-secrets",
    ].flatMap((folder) =>
      readdirSync(folder)
        // Upstream's manifest has two empty Secrets that ArgoCD fills by itself.
        .filter((file) => file.endsWith(".yaml") && file !== "install.yaml")
        .map((file) => `${folder}/${file}`),
    );
    fact("files read", files.length);
    expect(files, "the bank's manifests were read").toContain(
      "k8s/20-deployment.yaml",
    );
    const secrets = files.filter((file) =>
      /^kind:\s*["']?Secret["']?\s*$/m.test(readFileSync(file, "utf8")),
    );
    expect(secrets, "no Secret in Git").toEqual([]);
  });

  // ArgoCD deploys GitHub's main, so the check before a push has to go around
  // it, or it would test the version before the change.
  test("the check before a push tests this PC's files, not GitHub's main", () => {
    expected(
      "npm run k8s:tf:full and k8s:tf:local apply this PC's files with images built here, and never name ArgoCD; only k8s:tf:up switches it on",
    );
    const code = readFileSync("scripts/k8s-tf.js", "utf8");
    const body = (name: string) =>
      code.match(
        new RegExp(`^function ${name}\\(\\) \\{[\\s\\S]*?^\\}`, "m"),
      )?.[0] ?? "";
    expect(body("full"), "the check builds this PC's cluster").toContain(
      "local();",
    );
    expect(body("local"), "the images are built here").toContain(
      "buildTagged(IMAGE",
    );
    expect(body("local"), "no ArgoCD in it").not.toContain("-var argocd");
    expect(body("up"), "ArgoCD is in this one").toContain("-var argocd=true");
  });

  // The helper has the address from the files the cluster is built from.
  test("the sign-in helper opens the address the cluster publishes", () => {
    expected(
      "http://argocd.localhost:4280: the Ingress's name, on the front door's port in kind/kind-config.yaml",
    );
    fact("address", URL);
    expect(URL, "the screen's address").toBe("http://argocd.localhost:4280");
    expect(
      readFileSync("kind/kind-config.yaml", "utf8"),
      "kind publishes the front door on that port, on this PC only",
    ).toMatch(
      new RegExp(
        `containerPort: 80\\s+hostPort: ${FRONT_DOOR_PORT}\\s+listenAddress: "127\\.0\\.0\\.1"`,
      ),
    );
    expect(
      readFileSync("argocd/namespace.yaml", "utf8"),
      "the namespace it looks in",
    ).toContain(`name: ${NAMESPACE}`);
    expect(
      clusterArgs({ kubeconfig: "some/file" }),
      "Terraform's cluster, by its file",
    ).toEqual(["--kubeconfig", "some/file"]);
    expect(
      clusterArgs({ context: "kind-agents-playground" }),
      "kind's cluster, by its name",
    ).toEqual(["--context", "kind-agents-playground"]);
  });

  // The first password goes to the clipboard program's input and nowhere else:
  // not to a log, not onto a command line.
  test("the first password goes to the clipboard and is never printed", () => {
    expected(
      "no log or command line in the script holds the password; the clipboard program reads it from its input",
    );
    const code = readFileSync("scripts/k8s-argocd.js", "utf8");
    const logs = [
      ...code.matchAll(/(?:console\.\w+|stop)\(([\s\S]*?)\);/g),
    ].map((m) => m[1]);
    fact("log calls", logs.length);
    expect(logs.length, "the script's messages were found").toBeGreaterThan(3);
    for (const call of logs) {
      // The word may appear in a sentence; the value may not.
      const values = call.replace(/"[^"]*"/g, "");
      expect(values, "a message never holds the password").not.toMatch(
        /\bpassword\b|firstPassword|result\.stdout/,
      );
    }
    expect(code, "handed over as input").toContain("{ input: text }");
    expect(clipboardCommand("win32"), "Windows' own program").toEqual([
      "clip.exe",
      [],
    ]);
  });
});
