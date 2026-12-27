#!/usr/bin/env node

// Strict mode for the whole file.
"use strict";

// The second cluster, "staging", next to the one npm run k8s:tf:up makes:
//
//   npm run k8s:staging:up      start it, and have ArgoCD deploy the bank to it
//   npm run k8s:staging:test    the bank canary against it
//   npm run k8s:staging:down    take it down; the first cluster stays
//
// It is k3s in one Docker container (k3d/staging.yaml). ArgoCD stays in the first
// cluster and deploys to both. What this script does is introduce them to each other:
// the key that opens the sealed secret goes into the new cluster, and a token that
// lets ArgoCD in goes into the first one. After that everything comes from Git
// (gitops/staging.yaml), in the version gitops/staging/kustomization.yaml names.

// Files, paths, and running programs.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
// The first cluster, and how kubectl is told about it.
const { STAGING_CONTEXT, currentCluster } = require("./k8s-k9s");
const { NAMESPACE: ARGOCD, clusterArgs } = require("./k8s-argocd");
// The key that opens the sealed secret.
const { CERT, KEY_FILE, keyFits, savedKeys } = require("./seal-secret");

// The repo's root, and the files this script hands over.
const ROOT = path.resolve(__dirname, "..");
const CONFIG = path.join(ROOT, "k3d", "staging.yaml");
const ACCESS = path.join(ROOT, "k3d", "argocd-access.yaml");
const PROJECT = path.join(ROOT, "gitops", "project.yaml");
const APPLICATION = path.join(ROOT, "gitops", "staging.yaml");

// The cluster's name, the port the bank answers on, and the address ArgoCD knows it
// by, each from the file that decides it.
const read = (file) => fs.readFileSync(file, "utf8");
const CLUSTER = read(CONFIG).match(/^ {2}name: (\S+)$/m)[1];
const PORT = read(CONFIG).match(/port: 127\.0\.0\.1:(\d+):/)[1];
const SERVER = read(APPLICATION).match(/^ {4}server: (\S+)$/m)[1];
// The Application's name, and the objects this script makes.
const NAME = read(APPLICATION).match(/^ {2}name: (\S+)$/m)[1];
const ACCOUNT = "argocd-manager";
const CLUSTER_SECRET = "cluster-staging";

// Runs a program without a shell and returns what it printed. A failure carries the
// program's own words, never its input, which may hold the token.
function run(program, args, input) {
  const result = spawnSync(program, args, {
    cwd: ROOT,
    input,
    encoding: "utf8",
    windowsHide: true,
  });
  if (result.error || result.status !== 0) {
    throw new Error(
      `${path.basename(program)} ${args.slice(0, 6).join(" ")}\n${result.error ? result.error.message : result.stderr.trim()}`,
    );
  }
  return result.stdout.trim();
}

// kubectl on the second cluster, and on the first one, where ArgoCD is.
const staging = (args, input) =>
  run("kubectl", ["--context", STAGING_CONTEXT, ...args], input);
function first(args, input) {
  const cluster = currentCluster();
  if (!cluster) {
    throw new Error("The first cluster is not up: npm run k8s:tf:up");
  }
  return run("kubectl", [...clusterArgs(cluster), ...args], input);
}

// k3d: on PATH, or in the folder winget puts it in, which a terminal that was open
// before the install does not know yet.
function findK3d(env = process.env, platform = process.platform) {
  const file = platform === "win32" ? "k3d.exe" : "k3d";
  const folders = (env.PATH || env.Path || "").split(path.delimiter);
  if (platform === "win32" && env.LOCALAPPDATA) {
    const packages = path.join(
      env.LOCALAPPDATA,
      "Microsoft",
      "WinGet",
      "Packages",
    );
    if (fs.existsSync(packages)) {
      folders.push(
        ...fs
          .readdirSync(packages)
          .filter((name) => name.startsWith("k3d.k3d_"))
          .map((name) => path.join(packages, name)),
      );
    }
  }
  const folder = folders.find((f) => f && fs.existsSync(path.join(f, file)));
  if (!folder) {
    throw new Error(
      "k3d is not installed. Install it with:\n  winget install --id k3d.k3d --exact",
    );
  }
  return path.join(folder, file);
}

// Whether the second cluster is there.
function exists(k3d) {
  return JSON.parse(run(k3d, ["cluster", "list", "-o", "json"]) || "[]").some(
    (cluster) => cluster.name === CLUSTER,
  );
}

// Says what is happening, one line per step.
const say = (text) => console.log(`> ${text}`);

// What ArgoCD needs to know about the second cluster, as the Secret it looks for: the
// address, the account's token, and the certificate that proves the address.
function clusterSecret({ token, ca }) {
  return {
    apiVersion: "v1",
    kind: "Secret",
    type: "Opaque",
    metadata: {
      name: CLUSTER_SECRET,
      namespace: ARGOCD,
      labels: { "argocd.argoproj.io/secret-type": "cluster" },
    },
    stringData: {
      name: "staging",
      server: SERVER,
      config: JSON.stringify({
        bearerToken: token,
        tlsClientConfig: { insecure: false, caData: ca },
      }),
    },
  };
}

// Why the bank is not running there, in ArgoCD's words.
function whyNot() {
  const { status = {} } = JSON.parse(
    first(["get", "application", NAME, "-n", ARGOCD, "-o", "json"]),
  );
  return [
    `ArgoCD says: ${status.sync?.status || "Unknown"}, ${status.health?.status || "Unknown"}`,
    ...(status.conditions || []).map((c) => `  - ${c.message}`),
    ...(status.operationState && status.operationState.phase !== "Succeeded"
      ? [`  - ${status.operationState.message}`]
      : []),
  ].join("\n");
}

// npm run k8s:staging:up
function up() {
  const k3d = findK3d();
  // ArgoCD first: without it nothing would be deployed here.
  try {
    first(["get", "application", "sandbox-bank", "-n", ARGOCD, "-o", "name"]);
  } catch {
    throw new Error(
      "The first cluster has to be up, with ArgoCD in it: npm run k8s:tf:up",
    );
  }
  if (!keyFits(read(CERT), savedKeys())) {
    throw new Error(
      "The secret in Git is locked, and the key that opens it is not on this machine\n(gitops/.sealing-key/key.json; Git never has it).",
    );
  }

  if (exists(k3d)) {
    say("The staging cluster is already up.");
  } else {
    say("Starting the staging cluster (k3s, one container)...");
    run(k3d, ["cluster", "create", "--config", CONFIG]);
  }

  say("Giving it the key that opens the sealed secret...");
  staging([
    ...["apply", "--server-side", "--force-conflicts"],
    ...["-f", KEY_FILE],
  ]);
  staging([
    ...["apply", "--server-side", "--force-conflicts"],
    ...["-k", "sealed-secrets"],
  ]);

  say("Letting ArgoCD in, with an account of its own...");
  staging(["apply", "--server-side", "-f", ACCESS]);
  const account = `secret/${ACCOUNT}-token`;
  staging([
    ...["wait", account, "-n", "kube-system"],
    ...["--for=jsonpath={.data.token}", "--timeout=60s"],
  ]);
  const { data } = JSON.parse(
    staging(["get", account, "-n", "kube-system", "-o", "json"]),
  );
  first(
    ["apply", "--server-side", "--force-conflicts", "-f", "-"],
    JSON.stringify(
      clusterSecret({
        token: Buffer.from(data.token, "base64").toString("utf8"),
        ca: data["ca.crt"],
      }),
    ),
  );
  staging([
    ...["rollout", "status", "deployment/sealed-secrets-controller"],
    ...["-n", "kube-system", "--timeout=300s"],
  ]);

  say("ArgoCD deploys the bank to it...");
  first(["apply", "--server-side", "--force-conflicts", "-f", PROJECT]);
  // Made anew each time, so that what it says is about now. The bank in the staging
  // cluster stays as it is: ArgoCD only forgets it and finds it again.
  first(["delete", "-f", APPLICATION, "--ignore-not-found"]);
  first(["apply", "--server-side", "--force-conflicts", "-f", APPLICATION]);
  // ArgoCD's first look. If it can't read Git, or the project refuses this, waiting
  // changes nothing: stop with the reason.
  const application = [`application/${NAME}`, "-n", ARGOCD];
  first([
    ...["wait", ...application],
    ...["--for=jsonpath={.status.reconciledAt}", "--timeout=120s"],
  ]);
  const { status } = JSON.parse(first(["get", ...application, "-o", "json"]));
  if ((status.conditions || []).some((c) => /Error$/.test(c.type))) {
    throw new Error(whyNot());
  }
  try {
    for (const [field, value] of [
      ["sync", "Synced"],
      ["health", "Healthy"],
    ]) {
      first([
        ...["wait", `application/${NAME}`, "-n", ARGOCD],
        `--for=jsonpath={.status.${field}.status}=${value}`,
        "--timeout=600s",
      ]);
    }
  } catch (error) {
    throw new Error(`${error.message}\n\n${whyNot()}`);
  }

  const images = first([
    ...["get", "application", NAME, "-n", ARGOCD],
    ...["-o", "jsonpath={.status.summary.images}"],
  ]);
  const version = images.match(/sandbox-bank:([0-9a-f]{40})/)?.[1] ?? images;
  console.log(
    `\nStaging runs version ${version}, as Git says.\n  The bank there: http://127.0.0.1:${PORT}/app\n  Watch it:       npm run k8s:staging:k9s\n  Take it down:   npm run k8s:staging:down\n`,
  );
}

// npm run k8s:staging:test: the bank canary, and the bank's way to Insights, on this
// cluster. The script is the first cluster's own.
function test() {
  const result = spawnSync(
    process.execPath,
    [path.join(__dirname, "k8s-test.js")],
    {
      cwd: ROOT,
      stdio: "inherit",
      env: {
        ...process.env,
        K8S_CANARY_CONTEXT: STAGING_CONTEXT,
        K8S_CANARY_PORT: PORT,
      },
    },
  );
  process.exitCode = result.status ?? 1;
}

// npm run k8s:staging:down: ArgoCD forgets the cluster first, or it would go on
// calling a cluster that is gone. With the first cluster down there is nothing to
// forget.
function down() {
  const k3d = findK3d();
  if (currentCluster()) {
    say("ArgoCD forgets the staging cluster...");
    first(["delete", "-f", APPLICATION, "--ignore-not-found"]);
    first([
      ...["delete", "secret", CLUSTER_SECRET, "-n", ARGOCD],
      "--ignore-not-found",
    ]);
  }
  if (exists(k3d)) {
    say("Taking the staging cluster down...");
    run(k3d, ["cluster", "delete", CLUSTER]);
  }
  console.log("\nThe staging cluster is gone.\n");
}

// Run when called as a script; the tests import the rest.
if (require.main === module) {
  const action = { up, test, down }[process.argv[2]];
  if (!action) {
    console.error("Usage: node scripts/k8s-staging.js <up|test|down>");
    process.exit(1);
  }
  try {
    action();
  } catch (error) {
    console.error(`\n${error.message}\n`);
    process.exit(1);
  }
}

module.exports = { CLUSTER, PORT, SERVER, clusterSecret, findK3d };
