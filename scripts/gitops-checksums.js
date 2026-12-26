#!/usr/bin/env node

// Strict mode for the whole file.
"use strict";

// npm run k8s:checksums: the fingerprints that restart the bank in the cluster when
// only a setting or the secret changes.
//
// Kubernetes updates a ConfigMap or a Secret and leaves the running pods with the
// values they started with. So gitops/bank/kustomization.yaml puts a fingerprint of
// each file on the pods that read it: a changed file is a changed pod, and that is
// a real restart. (Terraform does the same for a cluster from this PC's files.)
//
// Nobody has to remember it: .githooks/pre-commit runs this for every commit, npm run
// k8s:seal runs it after sealing, and tests/e2e/infra/argocd.spec.ts fails when a
// fingerprint is not its file's.
//
//   node scripts/gitops-checksums.js            write them, say what changed
//   node scripts/gitops-checksums.js --check    change nothing, exit 1 when stale

// A file's fingerprint, reading and writing, and paths.
const crypto = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");

// The repo's root, the file with the fingerprints, and what each one is of.
const ROOT = path.resolve(__dirname, "..");
const TARGET = "gitops/bank/kustomization.yaml";
const SOURCES = {
  "agents-playground/config-checksum": "k8s/10-configmap.yaml",
  "agents-playground/secret-checksum":
    "gitops/bank/insights-secret.sealed.yaml",
};

// The same fingerprint on every system: line ends don't count.
function checksum(text) {
  return crypto
    .createHash("sha1")
    .update(text.replace(/\r\n/g, "\n"))
    .digest("hex");
}

// The text with every fingerprint brought up to date. read gives a file's text.
function withChecksums(text, read) {
  let result = text;
  for (const [name, file] of Object.entries(SOURCES)) {
    const line = new RegExp(`(${name}: )"[0-9a-f]*"`, "g");
    if (!line.test(text)) throw new Error(`${TARGET} has no ${name} line.`);
    result = result.replace(line, `$1"${checksum(read(file))}"`);
  }
  return result;
}

// Brings the file up to date; true when that changed it. With check nothing is
// written.
function update({ check = false } = {}) {
  const read = (file) => fs.readFileSync(path.join(ROOT, file), "utf8");
  const before = read(TARGET);
  const after = withChecksums(before, read);
  if (after === before) return false;
  if (!check) fs.writeFileSync(path.join(ROOT, TARGET), after);
  return true;
}

// Run when called as a script; the tests and scripts/seal-secret.js import the rest.
if (require.main === module) {
  const check = process.argv.includes("--check");
  try {
    const changed = update({ check });
    if (changed && check) {
      console.error(
        `The fingerprints in ${TARGET} are old. Run: npm run k8s:checksums`,
      );
      process.exit(1);
    }
    console.log(
      changed
        ? `[checksums] ${TARGET}: a setting or the secret changed, so the pods that read it restart.`
        : "[checksums] Up to date.",
    );
  } catch (error) {
    console.error(`[checksums] ${error.message}`);
    process.exit(1);
  }
}

module.exports = { SOURCES, TARGET, checksum, update, withChecksums };
