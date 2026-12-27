// Reading files.
import { readFileSync, readdirSync } from "node:fs";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The line that names a version, in either cluster's file.
import {
  STAGING_FILE,
  VERSION_FILE,
  versionIn,
} from "../../../scripts/bank-version.js";
// The second cluster's name, port and address, and what ArgoCD is told about it.
import {
  CLUSTER,
  PORT,
  SERVER,
  clusterSecret,
} from "../../../scripts/k8s-staging.js";

// The guard on the second local cluster, "staging" (2026-12-27): k3s in Docker, to
// which the first cluster's ArgoCD deploys the bank from Git, in a version of its own.
// It only reads files: no cluster, no Docker, no network.

const read = (file: string) => readFileSync(file, "utf8");
// A file without its comments.
const code = (file: string) =>
  read(file)
    .split("\n")
    .filter((line) => !/^\s*(#|\/\/)/.test(line))
    .join("\n");
// The values after "key:" in a YAML file.
const values = (text: string, key: string) =>
  [...text.matchAll(new RegExp(`^[ -]*${key}: (\\S.*)$`, "gm"))].map(
    (match) => match[1],
  );

test.describe("The second cluster, staging (guard)", () => {
  // One exact k3s, reachable from this PC only.
  test("the cluster is one exact k3s, open to this PC only", () => {
    expected(
      "k3d/staging.yaml: the image by version and digest, both ports on 127.0.0.1, on kind's Docker network, and kubectl stays on the first cluster",
    );
    const config = code("k3d/staging.yaml");
    fact("cluster", CLUSTER);
    fact("image", values(config, "image")[0]);
    expect(values(config, "image"), "one exact image").toEqual([
      expect.stringMatching(
        /^docker\.io\/rancher\/k3s:v\d+\.\d+\.\d+-k3s\d+@sha256:[0-9a-f]{64}$/,
      ),
    ]);
    expect(values(config, "hostIP"), "its API, on this PC").toEqual([
      '"127.0.0.1"',
    ]);
    // The bank's Service has the same port in every cluster.
    const nodePort = values(code("k8s/30-service.yaml"), "nodePort")[0];
    expect(values(config, "port"), "the bank, on this PC").toEqual([
      `127.0.0.1:${PORT}:${nodePort}`,
    ]);
    expect(values(config, "network"), "where ArgoCD reaches it").toEqual([
      "kind",
    ]);
    expect(
      values(config, "switchCurrentContext"),
      "a plain kubectl still means the first cluster",
    ).toEqual(["false"]);
  });

  // Development and staging are the same bank; staging changes only on its own line.
  test("staging is the development bank with a version line of its own", () => {
    expected(
      "gitops/staging/kustomization.yaml builds on ../bank and nothing else, names one full commit id for both images, and keeps the bank at one copy",
    );
    const text = code(STAGING_FILE);
    fact("development", versionIn(read(VERSION_FILE)));
    fact("staging", versionIn(read(STAGING_FILE)));
    expect(text, "the same manifests").toMatch(
      /^resources:\n {2}- \.\.\/bank\n\n?images:/m,
    );
    expect(versionIn(text), "a full commit id").toMatch(/^[0-9a-f]{40}$/);
    expect(values(text, "newTag"), "one line for both images").toEqual([
      `&version "${versionIn(text)}"`,
      "*version",
    ]);
    // The bank keeps who is signed in in its own memory (k8s/20-deployment.yaml).
    expect(text, "the bank is not scaled").not.toContain(
      "name: agents-playground\n    patch: |-\n      - op: replace\n        path: /spec/replicas",
    );
  });

  // Both environments follow Git in the same way.
  test("both applications follow this repository's main under one policy", () => {
    expected(
      "gitops/staging.yaml differs from gitops/application.yaml only in its name, its folder and its cluster",
    );
    const lines = (file: string) =>
      code(file)
        .split("\n")
        .filter((line) => line.trim());
    const development = lines("gitops/application.yaml");
    const staging = lines("gitops/staging.yaml");
    const different = staging.filter((line, i) => line !== development[i]);
    fact("only in staging", different);
    expect(staging.length, "the same lines").toBe(development.length);
    expect(
      different.map((line) => line.trim()),
      "name, folder, cluster",
    ).toEqual([
      "name: sandbox-bank-staging",
      "path: gitops/staging",
      `server: ${SERVER}`,
    ]);
  });

  // The project is what stops a wrong or hostile Application.
  test("the project allows this repository, the bank's namespace and the bank's kinds, nothing more", () => {
    expected(
      "gitops/project.yaml: one repository, one namespace in two clusters, no wildcard, no plain Secret and no rights (RBAC); both applications are in it",
    );
    const project = code("gitops/project.yaml");
    const name = values(project, "name")[0];
    expect(project, "no wildcard anywhere").not.toContain("*");
    expect(
      project.match(/^ {4}- (https:\S+)$/gm)?.map((line) => line.trim()),
      "this repository only",
    ).toEqual(["- https://github.com/asaf-1/Agents-Sandbox.git"]);
    expect(values(project, "server"), "the two clusters").toEqual([
      "https://kubernetes.default.svc",
      SERVER,
    ]);
    expect(
      [...new Set(values(project, "namespace"))],
      "the bank's namespace (argocd is where the project itself is)",
    ).toEqual(["argocd", "agents-playground"]);

    const kinds = values(project, "kind");
    fact("kinds", kinds);
    for (const kind of ["Secret", "Role", "RoleBinding", "ClusterRole"]) {
      expect(kinds, `ArgoCD refuses a ${kind} from Git`).not.toContain(kind);
    }
    for (const file of ["gitops/application.yaml", "gitops/staging.yaml"]) {
      expect(values(code(file), "project"), `${file} is in it`).toEqual([name]);
    }
  });

  // ArgoCD's account in the second cluster writes what the bank has, no more.
  test("ArgoCD is not an administrator in the second cluster", () => {
    expected(
      "k3d/argocd-access.yaml: reads everything; writes only the kinds of objects in the bank's project; no cluster-admin, no write to Secrets or rights",
    );
    const access = code("k3d/argocd-access.yaml");
    expect(access, "no administrator").not.toContain("cluster-admin");

    // Each rule: its resources and what it may do with them.
    const rules = [
      ...access.matchAll(/resources: (\[.*\])\n\s+verbs: (\[.*\])/g),
    ].map(([, resources, verbs]) => ({
      resources: JSON.parse(resources) as string[],
      verbs: JSON.parse(verbs) as string[],
    }));
    const writes = rules.filter((rule) =>
      rule.verbs.some((verb) => !["get", "list", "watch"].includes(verb)),
    );
    const written = writes.flatMap((rule) => rule.resources).sort();
    fact("written", written);
    expect(rules.length, "the rules were read").toBeGreaterThan(3);
    expect(
      writes.flatMap((rule) => rule.verbs),
      "every verb is named",
    ).not.toContain("*");
    expect(written, "the bank's kinds").toEqual([
      "configmaps",
      "deployments",
      "ingresses",
      "namespaces",
      "networkpolicies",
      "sealedsecrets",
      "services",
    ]);
  });

  // The token opens the second cluster: it goes from one kubectl into the other.
  test("ArgoCD's token is never shown or put on a command line, and the connection is checked", () => {
    expected(
      "the token travels on kubectl's input; no message of the script holds it; the certificate is checked, not skipped",
    );
    const secret = clusterSecret({ token: "a-token", ca: "a-certificate" });
    const config = JSON.parse(secret.stringData.config);
    expect(config, "the certificate is checked").toEqual({
      bearerToken: "a-token",
      tlsClientConfig: { insecure: false, caData: "a-certificate" },
    });
    expect(secret.stringData.server, "the address in Git").toBe(SERVER);

    const script = code("scripts/k8s-staging.js");
    const said = [
      ...script.matchAll(/(?:console\.\w+|say)\(([\s\S]*?)\);/g),
    ].map((match) => match[1]);
    fact("messages", said.length);
    expect(said.length, "the messages were found").toBeGreaterThan(5);
    for (const message of said) {
      expect(message, "no message holds it").not.toMatch(/token|data\b/);
    }
    // Used once, and there it is part of the input ({.data.token} is only a wait).
    expect(
      script.match(/(?<!\.)\bdata\.token/g)?.length,
      "read in one place",
    ).toBe(1);
    expect(script, "handed over as input").toMatch(
      /"-f", "-"\],\s+JSON\.stringify\(\s*clusterSecret\(/,
    );
  });

  // It takes a second cluster on this PC; nothing on GitHub starts one.
  test("no workflow starts the second cluster", () => {
    expected("no file in .github/workflows names k3d or the staging cluster");
    const folder = ".github/workflows";
    const naming = readdirSync(folder).filter((file) =>
      /\bk3d\b|k8s:staging|k8s-staging/.test(read(`${folder}/${file}`)),
    );
    fact("workflows that name it", naming.join(", ") || "none");
    expect(naming, "this PC only").toEqual([]);
  });
});
