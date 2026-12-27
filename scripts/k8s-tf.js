#!/usr/bin/env node

// Strict mode for the whole file.
"use strict";

// The Terraform path to the local kind cluster: npm run k8s:tf:up (the bank from
// Git, through ArgoCD), k8s:tf:local (the bank from this PC's files), k8s:tf:down,
// and k8s:tf:full (local, the whole suite, then down).
//
// Terraform (terraform/) owns the cluster, the image loads, the manifests,
// ArgoCD, and the secret the bank and the Insights service share. Building the two images
// (the app, and services/insights) stays out here, because Terraform can only
// learn an image's identity after the build, and it needs that identity at
// plan time to decide whether anything changed.
//
// So each tag is taken from the built image's content ID. Docker's build cache
// makes an unchanged working tree produce the same ID, hence the same tag, and
// `apply` reports no changes. A code change produces a new ID, a new tag, a
// changed Deployment spec and a real rollout - no `rollout restart` needed, which
// is the workaround npm run k8s:deploy has to use with its fixed :local tag.

// Files, the temp folder, paths, and running commands.
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
// Finding the binary, with the winget fallback, lives in terraform-bin.js so
// scripts/github-tf.js uses the same one.
const { findTerraform, onPath } = require("./terraform-bin");
// The key that opens the secret Git holds locked.
const { CERT, keyFits, savedKeys } = require("./seal-secret");

// Every Terraform command runs inside terraform/.
const TF = `${findTerraform()} -chdir=terraform`;
// The app image's name.
const IMAGE = "agents-playground";
// The Insights service's image, built from its own folder (services/insights).
const INSIGHTS_IMAGE = "sandbox-insights";
const INSIGHTS_CONTEXT = "services/insights";

// The kind provider writes the cluster's admin kubeconfig here on apply and
// leaves it behind on destroy. It is gitignored, but credentials for a cluster
// that no longer exists have no reason to stay on disk.
const KUBECONFIG_FILE = path.join(
  __dirname,
  "..",
  "terraform",
  "agents-playground-config",
);

// A failed step throws rather than calling process.exit, because process.exit
// skips `finally` - and full() depends on its teardown running after any failure.
class StepError extends Error {
  // The message, plus the exit code.
  constructor(message, exitCode) {
    super(message);
    this.exitCode = exitCode;
  }
}

// One command string with shell: true, for the reasons scripts/k8s-test.js
// records: Node refuses to spawn a Windows .cmd shim without a shell, and an args
// array alongside shell: true raises DEP0190. Every command is built from
// constants here plus a tag checked against a hex pattern below.
function run(command) {
  // Show the command first.
  console.log(`\n> ${command}\n`);

  // Run it, printing its output as it goes.
  const result = spawnSync(command, { stdio: "inherit", shell: true });

  // It could not start: fail with the reason.
  if (result.error) {
    throw new StepError(
      `Failed to run: ${command}\n${result.error.message}`,
      1,
    );
  }

  // It failed: fail with its exit code.
  if (result.status !== 0) {
    throw new StepError(
      `Failed (exit ${result.status}): ${command}`,
      result.status === null ? 1 : result.status,
    );
  }
}

// Run a command quietly and return what it printed; a failure throws.
function read(command) {
  const result = spawnSync(command, { shell: true, encoding: "utf8" });

  // It failed or could not start: fail with its error text.
  if (result.error || result.status !== 0) {
    throw new StepError(`Failed to run: ${command}\n${result.stderr || ""}`, 1);
  }

  // What it printed.
  return result.stdout.trim();
}

// Every up after a code change builds a new tag, and Docker never deletes an
// image by itself, so without this each run would leave another ~950 MB image
// behind. Nothing on the host needs the old ones: `kind load` gave the node its
// own copy of the image it runs. A failed removal only warns, so it never turns
// a successful apply or destroy into a failure.
function removeImages(image, keep) {
  // The tags of this image, minus the ones to keep. Only valid tag names pass,
  // because they go into a command.
  const tags = read(`docker images ${image} --format "{{.Tag}}"`)
    .split(/\r?\n/)
    .filter((t) => /^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$/.test(t))
    .filter((t) => !keep.includes(t));

  // Nothing to remove.
  if (tags.length === 0) {
    return;
  }

  // Remove them all in one command, shown first.
  const command = `docker rmi ${tags.map((t) => `${image}:${t}`).join(" ")}`;
  console.log(`\n> ${command}\n`);

  // Run it.
  const result = spawnSync(command, { stdio: "inherit", shell: true });

  // A failed removal only warns.
  if (result.error || result.status !== 0) {
    console.warn(
      `\nCould not remove old ${image} images. List them with: docker images ${image}\n`,
    );
  }
}

// Builds an image as name:local from a folder, and tags it by its content too.
// Returns that tag.
function buildTagged(image, context) {
  // --provenance/--sbom off, as in k8s-canary.yml: buildx otherwise emits an OCI
  // index that some kind versions decline to load.
  run(
    `docker build --provenance=false --sbom=false -t ${image}:local ${context}`,
  );

  // The image's content ID, cut to a 12-character tag.
  const id = read(`docker image inspect ${image}:local --format "{{.Id}}"`);
  const tag = id.replace(/^sha256:/, "").slice(0, 12);

  // Anything but 12 hex characters is refused, because the tag goes into
  // commands.
  if (!/^[0-9a-f]{12}$/.test(tag)) {
    throw new StepError(`Unexpected image ID from docker: ${id}`, 1);
  }

  run(`docker tag ${image}:local ${image}:${tag}`);
  return tag;
}

// Where the bank in the cluster that is up comes from: "git" (ArgoCD), "local"
// (this PC's files), or null with no cluster.
function clusterMode() {
  const result = spawnSync(`${TF} output -json`, {
    shell: true,
    encoding: "utf8",
  });
  const outputs = result.status === 0 ? JSON.parse(result.stdout || "{}") : {};
  if (!outputs.url) return null;
  return outputs.argocd_url ? "git" : "local";
}

// One cluster holds one kind of bank. Changing it in place would have Terraform
// delete the objects ArgoCD is creating at that moment, or the other way round.
function sameModeOrStop(mode) {
  const up = clusterMode();
  if (up && up !== mode) {
    throw new StepError(
      `The cluster that is up runs the bank from ${up === "git" ? "Git, through ArgoCD" : "this PC's files"}.\nTake it down first: npm run k8s:tf:down`,
      1,
    );
  }
}

// Says when the files on this PC are not what ArgoCD deploys. It reads GitHub's
// main, so a change not merged yet is not in the cluster, and that is easy to miss.
function sayWhatArgoReads() {
  const changed = spawnSync("git diff --quiet origin/main -- k8s gitops", {
    shell: true,
  });
  const untracked = spawnSync(
    "git ls-files --others --exclude-standard k8s gitops",
    { shell: true, encoding: "utf8" },
  );
  if (changed.status === 1 || (untracked.stdout || "").trim()) {
    console.log(
      "\nk8s/ or gitops/ on this PC differs from GitHub's main. ArgoCD deploys main,\n" +
        "so your change is not in this cluster. For a cluster from your files:\n" +
        "  npm run k8s:tf:local   (or k8s:tf:full, to test it and take it down)\n",
    );
  }
}

// The secret in Git is locked, and only the private key on the owner's machine opens
// it. Without the key the bank would start and never reach Insights, so it is said
// here, before anything is built.
function haveKeyOrStop() {
  if (keyFits(fs.readFileSync(CERT, "utf8"), savedKeys())) return;
  throw new StepError(
    "The secret in Git is locked, and the key that opens it is not on this machine\n(gitops/.sealing-key/key.json; Git never has it).\n" +
      "A cluster from your own files needs no key: npm run k8s:tf:local\n" +
      "The owner can make a new key and secret: npm run k8s:seal -- --new-key",
    1,
  );
}

// Why the bank is not running, in ArgoCD's own words. Terraform only says that it
// waited: ArgoCD knows whether Git could not be read, a folder is missing, or an
// image did not come.
function sayWhyNotRunning() {
  const result = spawnSync(
    `kubectl --kubeconfig "${KUBECONFIG_FILE}" -n argocd get application sandbox-bank -o json`,
    { shell: true, encoding: "utf8" },
  );
  // No Application yet: the failure came earlier, and is already on the screen.
  if (result.status !== 0) return;
  const status = JSON.parse(result.stdout).status || {};

  // ArgoCD says that something is not healthy; the thing itself says why: a secret
  // no key opens, or a pod still waiting for its image or its secret.
  const things = spawnSync(
    `kubectl --kubeconfig "${KUBECONFIG_FILE}" -n agents-playground get sealedsecrets,pods -o json`,
    { shell: true, encoding: "utf8" },
  );
  const items =
    things.status === 0 ? JSON.parse(things.stdout || "{}").items || [] : [];
  const reasons = [
    ...items.flatMap((item) =>
      item.kind === "SealedSecret"
        ? (item.status?.conditions || [])
            .filter((c) => c.status === "False")
            .map((c) => `${item.metadata.name}: ${c.message}`)
        : (item.status?.containerStatuses || [])
            .filter((c) => c.state?.waiting)
            .map(
              (c) =>
                `${item.metadata.name}: ${c.state.waiting.reason} ${c.state.waiting.message || ""}`,
            ),
    ),
    ...(status.conditions || []).map((c) => c.message),
    ...(status.operationState && status.operationState.phase !== "Succeeded"
      ? [status.operationState.message]
      : []),
  ].filter(Boolean);
  console.error(
    `\nArgoCD says: ${status.sync?.status || "Unknown"}, ${status.health?.status || "Unknown"}\n` +
      reasons.map((reason) => `  - ${reason}\n`).join("") +
      "Its screen shows more: npm run k8s:argocd\n",
  );
}

// npm run k8s:tf:up: the cluster with ArgoCD, which deploys the version of the
// bank that Git names. Nothing is built here: the node downloads the images.
function up() {
  sameModeOrStop("git");
  haveKeyOrStop();
  run(`${TF} init -input=false`);
  // ArgoCD is switched on here and only here: the GitHub canary runs the same
  // terraform/ without it.
  try {
    run(`${TF} apply -input=false -auto-approve -var argocd=true`);
  } catch (error) {
    sayWhyNotRunning();
    throw error;
  }

  // The version that runs, from ArgoCD's own list of images.
  const images = read(
    `kubectl --kubeconfig "${KUBECONFIG_FILE}" -n argocd get application sandbox-bank -o jsonpath={.status.summary.images}`,
  );
  const version = images.match(/sandbox-bank:([0-9a-f]{40})/);
  console.log(
    `\nThe bank runs version ${version ? version[1] : images}, as Git says.\n`,
  );
  sayWhatArgoReads();
}

// npm run k8s:tf:local: the cluster from the files on this PC, code and
// manifests, without ArgoCD. Build the two images (the app and the Insights
// service), tag each by its content, and apply Terraform with those tags.
function local() {
  sameModeOrStop("local");
  const tag = buildTagged(IMAGE, ".");
  const insightsTag = buildTagged(INSIGHTS_IMAGE, INSIGHTS_CONTEXT);

  // Let Terraform create or update the cluster with them.
  run(`${TF} init -input=false`);
  run(
    `${TF} apply -input=false -auto-approve -var image_tag=${tag} -var insights_image_tag=${insightsTag}`,
  );

  // Keep only the images the cluster now runs (the same images as :local).
  removeImages(IMAGE, [tag, "local"]);
  removeImages(INSIGHTS_IMAGE, [insightsTag, "local"]);
}

// Not `terraform destroy`: its plan prints every attribute it removes, and
// tehcyx/kind does not mark the cluster's credentials sensitive, so the admin
// private key and kubeconfig would be printed on every down - and, once CI uses
// this, into public workflow logs. Instead the destroy is planned with its output
// captured, only the one-line summary is shown, and the saved plan is applied,
// which prints progress lines but never the diff. The plan file holds the same
// credentials, so it lives in the temp folder and is always deleted.
//
// up needs no such care: a new cluster's credentials only exist after apply, so
// its plan shows them as "(known after apply)".
function destroyQuietly() {
  // The plan file, in the temp folder, named for this process.
  const planFile = path.join(
    os.tmpdir(),
    `agents-playground-destroy-${process.pid}.tfplan`,
  );

  // The plan file is deleted at the end, even after an error.
  try {
    // Plan the destroy with its output captured, and keep only the summary
    // line.
    const plan = read(
      `${TF} plan -destroy -input=false -no-color -out="${planFile}"`,
    );
    const summary = plan
      .split(/\r?\n/)
      .map((line) => line.trim())
      .find((line) => /^(Plan:|No changes\.)/.test(line));

    // Show only that line.
    console.log(`\n${summary || "Destroy planned."}\n`);

    // Nothing to destroy: stop here.
    if (summary && summary.startsWith("No changes.")) {
      return;
    }

    // Apply the saved plan, which prints progress but never the diff.
    run(`${TF} apply -input=false "${planFile}"`);
  } finally {
    fs.rmSync(planFile, { force: true });
  }
}

// Tear the cluster down, then remove its images and its kubeconfig.
function down() {
  // init first so down also works from a fresh clone, where .terraform/ is
  // missing but a cluster from an earlier session may still be running.
  run(`${TF} init -input=false`);
  destroyQuietly();

  // Delete what the run made: the cluster (above), its two images and its
  // kubeconfig. Keep the cache - the kindest/node image and terraform/.terraform
  // are identical on every run, so deleting them would only make the next up
  // download about 1.4 GB again.
  removeImages(IMAGE, []);
  removeImages(INSIGHTS_IMAGE, []);
  fs.rmSync(KUBECONFIG_FILE, { force: true });

  // The second cluster is a container of its own, and goes on using memory.
  const second = spawnSync(
    'docker ps --quiet --filter "name=^k3d-sandbox-staging-server-0$"',
    { shell: true, encoding: "utf8" },
  );
  if ((second.stdout || "").trim()) {
    console.log(
      "\nThe staging cluster is still up. To take it down: npm run k8s:staging:down\n",
    );
  }
}

// npm run k8s:tf:full: a cluster from the files on this PC, the whole Playwright
// suite, then down: the check before a change is merged. A cluster that runs the
// bank from Git is taken down first, as this one would be at the end. Teardown runs
// however the first two end - a failed test, or an up that broke halfway - so
// nothing is ever left running, and the command still fails if anything did.
function full() {
  // The first error, if any.
  let failure = null;

  // Build and test; an error is kept for later.
  try {
    if (clusterMode() === "git") down();
    local();
    run("npm run k8s:test:full");
  } catch (error) {
    failure = error;
  }

  // Tear down whatever happened; a failed teardown says how to finish it.
  try {
    down();
  } catch (error) {
    console.error(
      "\nTeardown failed, so the cluster may still be running. Run: npm run k8s:tf:down\n",
    );
    failure = failure || error;
  }

  // Fail with the first error, after the teardown.
  if (failure) {
    throw failure;
  }
}

// npm run k8s:tf:check: the Terraform half of a pre-push check, so a formatting
// slip, a lock file left behind by a version bump, or a guard that no longer
// holds is caught here rather than on the PR. It is the same sequence
// terraform-validate.yml runs, minus the lock-platform check, which asks the
// registry for checksums and belongs on the runner.
//
// Nothing here creates a cluster or reads state: -backend=false, and the tests
// in terraform/tests/ run against mocked providers.
function check() {
  // Formatting, a set-up with no state, validation, and the guard tests.
  run(`${TF} fmt -recursive -check -diff`);
  run(`${TF} init -backend=false -input=false -lockfile=readonly`);
  run(`${TF} validate`);
  run(`${TF} test`);

  // TFLint is installed on the runner and rarely on a laptop. Skipping it here
  // costs only its style rules, and the PR check still runs them.
  if (onPath("tflint")) {
    run("tflint --chdir=terraform --format=compact");
  } else {
    console.log(
      "\nTFLint is not on PATH, so it was skipped. The PR check runs it.\n",
    );
  }
}

// The five commands.
const actions = { up, local, down, full, check };
// The one named on the command line.
const action = actions[process.argv[2]];

// An unknown command: show how to run it and stop.
if (!action) {
  console.error("Usage: node scripts/k8s-tf.js <up|local|down|full|check>");
  process.exit(1);
}

// Run it; a failed step prints its message and stops with its exit code.
try {
  action();
} catch (error) {
  console.error(`\n${error.message}\n`);
  process.exit(error.exitCode || 1);
}
