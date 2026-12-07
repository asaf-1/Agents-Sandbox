#!/usr/bin/env node

// Strict mode for the whole file.
"use strict";

// npm run k8s:deploy: the kind CLI path's deploy, onto a cluster npm run k8s:up
// made. It was one line in package.json; with a second image and a Secret it is
// this script (md/plans/insights-service-plan.md, 4.3).
//
//   1. build both images as :local, the app's and the Insights service's
//   2. load both onto the node (`kind load`; they exist in no registry)
//   3. the namespace, then the Secret the bank and the service share, made
//      once with a random value and never printed or written to a file
//   4. every manifest in k8s/ (not its folders: k8s/tests/ is the test
//      launcher's alone), then restart both Deployments, since the :local tag
//      never changes, and wait for both
//
// The Terraform path (npm run k8s:tf:up) does the same with tags taken from
// each image's content, and its own random secret.

// Random bytes, and running commands.
const crypto = require("node:crypto");
const { spawnSync } = require("node:child_process");

// The cluster, its namespace, and the two images with their build folders.
const CLUSTER = "agents-playground";
const NAMESPACE = "agents-playground";
const APP_IMAGE = "agents-playground:local";
const INSIGHTS_IMAGE = "sandbox-insights:local";
const SECRET = "sandbox-insights-secret";

// One command string with shell: true, for the reasons scripts/k8s-tf.js
// records (Windows .cmd shims, DEP0190). Every command is built from the
// constants above. Shown first; a failure stops the deploy with its exit code.
function run(command) {
  console.log(`\n> ${command}\n`);
  const result = spawnSync(command, { stdio: "inherit", shell: true });
  if (result.error || result.status !== 0) {
    console.error(`\nFailed: ${command}\n`);
    process.exit(result.status || 1);
  }
}

// 1. Both images. --provenance/--sbom off, as in k8s-canary.yml: buildx
// otherwise emits an OCI index that some kind versions decline to load.
run(`docker build --provenance=false --sbom=false -t ${APP_IMAGE} .`);
run(
  `docker build --provenance=false --sbom=false -t ${INSIGHTS_IMAGE} services/insights`,
);

// 2. Onto the node, both in one load.
run(`kind load docker-image ${APP_IMAGE} ${INSIGHTS_IMAGE} --name ${CLUSTER}`);

// 3. The namespace first, so the Secret has somewhere to live.
run(`kubectl apply -f k8s/00-namespace.yaml`);

// The Secret, only if it is missing: a new value on every deploy would leave a
// running pod with the old one. The value goes to kubectl on its standard
// input, so it is never on a command line, in this output or in a file.
const exists = spawnSync(
  `kubectl get secret ${SECRET} -n ${NAMESPACE} --ignore-not-found -o name`,
  { shell: true, encoding: "utf8" },
);
if (exists.status !== 0) {
  console.error(`\nCould not read the Secret ${SECRET}:\n${exists.stderr}`);
  process.exit(exists.status || 1);
}
if (exists.stdout.trim() === "") {
  console.log(
    `\n> kubectl apply -f - (the Secret ${SECRET}, a new random value)\n`,
  );
  const secret = {
    apiVersion: "v1",
    kind: "Secret",
    type: "Opaque",
    metadata: {
      name: SECRET,
      namespace: NAMESPACE,
      labels: { app: "sandbox-insights" },
    },
    stringData: { secret: crypto.randomBytes(24).toString("hex") },
  };
  const made = spawnSync("kubectl apply -f -", {
    shell: true,
    input: JSON.stringify(secret),
    stdio: ["pipe", "inherit", "inherit"],
  });
  if (made.error || made.status !== 0) {
    console.error(`\nFailed to make the Secret ${SECRET}.\n`);
    process.exit(made.status || 1);
  }
} else {
  console.log(`\nThe Secret ${SECRET} is already there; kept.\n`);
}

// 4. Every manifest directly in k8s/, then a restart of both, and the wait.
run(`kubectl apply -f k8s/`);
run(
  `kubectl rollout restart deployment/agents-playground deployment/sandbox-insights -n ${NAMESPACE}`,
);
run(
  `kubectl rollout status deployment/agents-playground -n ${NAMESPACE} --timeout=180s`,
);
run(
  `kubectl rollout status deployment/sandbox-insights -n ${NAMESPACE} --timeout=180s`,
);
