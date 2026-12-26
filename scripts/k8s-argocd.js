#!/usr/bin/env node

// Strict mode for the whole file.
"use strict";

// npm run k8s:argocd: how to get into ArgoCD's screen on the local cluster.
//
// ArgoCD makes a first password by itself, a new one in each new cluster, and
// keeps it in a Secret. This script checks that the screen answers, puts that
// password into the clipboard, and says where to sign in and as whom. The
// password is never printed: a terminal keeps its history, and this one may be
// on a shared screen.
//
// After the first sign-in the password is changed on the screen and the Secret
// is deleted, as ArgoCD's documentation asks. From then on there is no first
// password to copy, and the script says so.

// Reading a file, one web request, and running kubectl and the clipboard.
const fs = require("node:fs");
const http = require("node:http");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
// Which cluster is up is decided in one place, shared with npm run k8s:k9s.
const { currentCluster } = require("./k8s-k9s");

// ArgoCD's namespace (argocd/namespace.yaml), the Secret it makes, and the
// user it belongs to.
const NAMESPACE = "argocd";
const FIRST_PASSWORD_SECRET = "argocd-initial-admin-secret";
const USER = "admin";

// The front door's host port (kind/kind-config.yaml) and the name ArgoCD's
// screen answers to (argocd/ingress.yaml, read here so it has one copy).
const FRONT_DOOR_PORT = 4280;
const HOST = fs
  .readFileSync(path.join(__dirname, "..", "argocd", "ingress.yaml"), "utf8")
  .match(/^\s*- host:\s*(\S+)\s*$/m)[1];
const URL = `http://${HOST}:${FRONT_DOOR_PORT}`;

// kubectl's arguments that name the cluster.
function clusterArgs(cluster) {
  return cluster.kubeconfig
    ? ["--kubeconfig", cluster.kubeconfig]
    : ["--context", cluster.context];
}

// The program that takes text on its input and puts it into the clipboard.
function clipboardCommand(platform = process.platform) {
  if (platform === "win32") return ["clip.exe", []];
  if (platform === "darwin") return ["pbcopy", []];
  return ["xclip", ["-selection", "clipboard"]];
}

// Whether the screen answers through the front door. The name goes in the Host
// header, because only browsers know that .localhost means this PC.
function screenAnswers() {
  return new Promise((resolve) => {
    const request = http.get(
      {
        host: "127.0.0.1",
        port: FRONT_DOOR_PORT,
        path: "/healthz",
        headers: { Host: HOST },
        timeout: 5000,
      },
      (response) => {
        response.resume();
        resolve(response.statusCode === 200);
      },
    );
    request.on("timeout", () => request.destroy());
    request.on("error", () => resolve(false));
  });
}

// The first password, or null when its Secret is gone. Any other problem with
// kubectl throws, with kubectl's own words.
function firstPassword(cluster) {
  const result = spawnSync(
    "kubectl",
    [
      ...clusterArgs(cluster),
      "--namespace",
      NAMESPACE,
      "get",
      "secret",
      FIRST_PASSWORD_SECRET,
      "--ignore-not-found",
      "--output",
      "jsonpath={.data.password}",
    ],
    { encoding: "utf8" },
  );
  if (result.error || result.status !== 0) {
    throw new Error(result.error ? result.error.message : result.stderr.trim());
  }
  return result.stdout
    ? Buffer.from(result.stdout, "base64").toString("utf8")
    : null;
}

// Puts text into the clipboard through the program's input, so it is never part
// of a command line either.
function copy(text) {
  const [command, args] = clipboardCommand();
  const result = spawnSync(command, args, { input: text });
  if (result.error || result.status !== 0) {
    throw new Error(`The clipboard program ${command} did not take it.`);
  }
}

// Stops with a message for the person.
function stop(message) {
  console.error(`\n${message}\n`);
  process.exit(1);
}

// Checks the cluster and the screen, copies the password, says how to sign in.
async function main() {
  const cluster = currentCluster();
  if (!cluster) {
    stop("No cluster is up. Start it with: npm run k8s:tf:up");
  }
  if (!(await screenAnswers())) {
    stop(
      `ArgoCD's screen does not answer at ${URL}.\nnpm run k8s:tf:up installs it and waits until it is ready.`,
    );
  }

  const password = firstPassword(cluster);
  console.log(`\nArgoCD: ${URL}\nUser:   ${USER}`);

  // Already changed and deleted: nothing to copy.
  if (password === null) {
    console.log(
      "\nThe first password is gone, so it was already changed. Sign in with yours.\n",
    );
    return;
  }

  copy(password);
  console.log(
    "\nThe first password is in your clipboard: paste it with Ctrl+V.\n",
  );
}

// Run when called as a script; the tests import the functions.
if (require.main === module) {
  main().catch((error) => stop(error.message));
}

// What tests/e2e/infra/argocd.spec.ts checks.
module.exports = {
  FIRST_PASSWORD_SECRET,
  FRONT_DOOR_PORT,
  HOST,
  NAMESPACE,
  URL,
  clipboardCommand,
  clusterArgs,
};
