#!/usr/bin/env node

// Strict mode for the whole file.
"use strict";

// npm run k8s:version: which version of the bank Git tells each cluster to run,
// and how to change it. The version is one line, a commit of main, in a file per
// cluster: gitops/bank/ for development and gitops/staging/ for staging. ArgoCD
// deploys what that line says once it is on GitHub's main.
//
//   npm run k8s:version                 what Git says, and what is saved
//   npm run k8s:version -- <commit>     development: another version, newer or older
//   npm run k8s:version -- newest       development: the newest one that is saved
//   npm run k8s:promote                 staging gets the version development has
//   npm run k8s:promote -- <commit>     staging: another version, to go back
//
// It changes that one line and nothing else: no commit, no push, no cluster.
// Before writing it checks that the commit is on main and that both images are
// really in GitHub's store, because a version that is not there would leave the
// cluster waiting for a download that never comes.

// Files, paths, and asking git.
const fs = require("node:fs");
const path = require("node:path");
const { spawnSync } = require("node:child_process");

// The repo's root, and the file with the line.
const ROOT = path.resolve(__dirname, "..");
const VERSION_FILE = "gitops/bank/kustomization.yaml";
// The second cluster's file, with a line of the same form.
const STAGING_FILE = "gitops/staging/kustomization.yaml";
// The line itself. &version is a YAML anchor: the Insights image repeats it. The
// quotes keep an id made only of digits from being read as a number.
const VERSION_LINE = /^(\s*newTag: &version )"([0-9a-f]{40})"$/m;
// Where publish-bank-images.yml saves the images, and their names.
const STORE = "https://ghcr.io";
const OWNER = "asaf-1";
const IMAGES = ["sandbox-bank", "sandbox-insights"];

// The version a text names, or null.
function versionIn(text) {
  return text.match(VERSION_LINE)?.[2] ?? null;
}

// The text with another version, everything else as it was.
function withVersion(text, version) {
  if (!/^[0-9a-f]{40}$/.test(version)) {
    throw new Error(`Not a full commit id: ${version}`);
  }
  if (!versionIn(text)) {
    throw new Error('The file has no "newTag: &version" line.');
  }
  return text.replace(VERSION_LINE, `$1"${version}"`);
}

// What git answers, or null when it says no.
function git(...args) {
  const result = spawnSync("git", args, { cwd: ROOT, encoding: "utf8" });
  return result.status === 0 ? result.stdout.trim() : null;
}

// A request to the store as anyone can make it: a token for reading one public
// image, given without a sign-in.
async function store(image, what) {
  const asked = await fetch(
    `${STORE}/token?scope=repository:${OWNER}/${image}:pull`,
    { signal: AbortSignal.timeout(15_000) },
  );
  const { token } = await asked.json();
  return fetch(`${STORE}/v2/${OWNER}/${image}/${what}`, {
    signal: AbortSignal.timeout(15_000),
    headers: {
      Authorization: `Bearer ${token}`,
      Accept:
        "application/vnd.oci.image.manifest.v1+json, application/vnd.docker.distribution.manifest.v2+json",
    },
  });
}

// The versions saved for both images, newest first by main's own history.
async function savedVersions() {
  const lists = await Promise.all(
    IMAGES.map(async (image) => {
      const answer = await store(image, "tags/list?n=1000");
      if (!answer.ok) {
        throw new Error(
          `GitHub's store answered ${answer.status} for ${image}`,
        );
      }
      return new Set((await answer.json()).tags);
    }),
  );
  const history = (git("rev-list", "origin/main") || "").split("\n");
  const known = new Set(history);
  return {
    saved: history.filter((commit) => lists.every((tags) => tags.has(commit))),
    // Saved after this copy of the repository was last brought up to date.
    newer: [...lists[0]].filter(
      (tag) => /^[0-9a-f]{40}$/.test(tag) && !known.has(tag),
    ).length,
  };
}

// A commit for a person: short id, date, subject.
function describe(commit) {
  return (
    git("log", "-1", "--format=%h  %cs  %s", commit) ||
    `${commit.slice(0, 7)}  (not in this copy of the repository)`
  );
}

// Says when the store has versions this copy of main does not know yet.
function sayNewer(newer) {
  if (newer) {
    console.log(
      `\n${newer} saved version${newer === 1 ? " is" : "s are"} newer than this PC's copy of main. Run git pull first to see ${newer === 1 ? "it" : "them"}.`,
    );
  }
}

// Says what Git and the store have.
function show(development, staging, saved, newer) {
  console.log(
    `\nGit tells the clusters to run:\n  development  ${describe(development)}\n  staging      ${describe(staging)}`,
  );
  console.log("\nSaved on GitHub, newest first:");
  for (const commit of saved.slice(0, 10)) {
    const where = [
      ...(commit === development ? ["development"] : []),
      ...(commit === staging ? ["staging"] : []),
    ].join(" and ");
    console.log(`  ${describe(commit)}${where ? `   <- ${where}` : ""}`);
  }
  if (saved.length > 10) console.log(`  and ${saved.length - 10} older`);
  sayNewer(newer);
  console.log(
    "\nDevelopment, another version: npm run k8s:version -- <commit>\nStaging, the version development has: npm run k8s:promote\n",
  );
}

// Shows the version, or writes the one asked for.
async function main(args) {
  // Which cluster's line, and the version asked for. Staging with no version gets
  // what development has.
  const forStaging = args.includes("--staging");
  const name = forStaging ? STAGING_FILE : VERSION_FILE;
  const file = path.join(ROOT, name);
  const lineOf = (which) => {
    const version = versionIn(fs.readFileSync(path.join(ROOT, which), "utf8"));
    if (!version) throw new Error(`${which} has no "newTag: &version" line.`);
    return version;
  };
  const development = lineOf(VERSION_FILE);
  const staging = lineOf(STAGING_FILE);
  const current = forStaging ? staging : development;
  const wanted =
    args.filter((arg) => arg !== "--staging")[0] ??
    (forStaging ? development : undefined);

  const { saved, newer } = await savedVersions();
  if (!wanted) return show(development, staging, saved, newer);
  if (wanted === "newest") sayNewer(newer);

  // The commit asked for, as its full id.
  const commit =
    wanted === "newest"
      ? saved[0]
      : /^[0-9a-f]{7,40}$/.test(wanted) &&
        git("rev-parse", "--verify", "--quiet", `${wanted}^{commit}`);
  if (!commit) {
    throw new Error(
      wanted === "newest"
        ? "No version is saved yet. Publish Bank Images on GitHub saves one after every merge."
        : `${wanted} is not a commit in this copy of the repository.`,
    );
  }
  if (!saved.includes(commit)) {
    throw new Error(
      `${commit.slice(0, 7)} is not saved on GitHub, or is not on main, so a cluster could not run it.\nSaved versions: npm run k8s:version`,
    );
  }
  if (commit === current) {
    console.log(
      `\nGit already says this version${forStaging ? " for staging" : ""}:\n  ${describe(commit)}\n`,
    );
    return;
  }

  fs.writeFileSync(file, withVersion(fs.readFileSync(file, "utf8"), commit));
  console.log(
    `\nChanged one line in ${name}:\n  from ${describe(current)}\n  to   ${describe(commit)}\n\nArgoCD deploys it after it is merged to main.\n`,
  );
}

// Run when called as a script; the tests import the functions.
if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`\n${error.message}\n`);
    process.exit(1);
  });
}

// What tests/e2e/infra/argocd.spec.ts checks.
module.exports = {
  IMAGES,
  OWNER,
  STAGING_FILE,
  VERSION_FILE,
  versionIn,
  withVersion,
};
