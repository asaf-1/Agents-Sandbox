#!/usr/bin/env node

// Strict mode for the whole file.
"use strict";

// npm run k8s:seal: a new secret for the bank and the Insights service, locked so
// that it can be kept in Git, which everyone can read.
//
//   npm run k8s:seal                 a new secret, locked with the key there is
//   npm run k8s:seal -- --new-key    a new key too (the first time, or a lost key)
//
// The lock has two halves. sealed-secrets/cert.pem only locks, and is in Git. The
// private half opens; it is in gitops/.sealing-key/, which Git ignores, and
// npm run k8s:tf:up hands it to the controller in each new cluster.
//
// The secret itself is random, made here, locked at once and shown to nobody: not
// printed, not written to a file, not on a command line. Nothing is committed and
// no cluster is touched: the locked file reaches the cluster after it is merged.

// Random bytes and fingerprints, files, the temp folder, and running programs.
const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { spawnSync } = require("node:child_process");
// The fingerprint that restarts the pods when the secret changes.
const { update: updateChecksums } = require("./gitops-checksums");

// The repo's root, and the files this script reads and writes.
const ROOT = path.resolve(__dirname, "..");
const CERT = path.join(ROOT, "sealed-secrets", "cert.pem");
const KEY_FILE = path.join(ROOT, "gitops", ".sealing-key", "key.json");
const SEALED = path.join(ROOT, "gitops", "bank", "insights-secret.sealed.yaml");
// Downloaded tools stay out of Git and off the PC's PATH.
const TOOLS = path.join(ROOT, ".artifacts", "tools");

// The Secret both services read (k8s/20-deployment.yaml, 25-insights-deployment).
// The lock holds for this name in this namespace only.
const SECRET = {
  name: "sandbox-insights-secret",
  namespace: "agents-playground",
};

// kubeseal, the official tool that locks: one version, the controller's
// (sealed-secrets/VERSION.md), and the SHA256 of each system's download. winget
// does not have it, so it is fetched here and nothing is installed.
const KUBESEAL = {
  version: "0.41.2",
  sha256: {
    "windows-amd64":
      "024375f645364b45fd543468885ed2b589fd3d04c721026e136605cebce58a3c",
    "linux-amd64":
      "666b5db6788ad1dedb56e2d97064e1cc3779aa77bbd6f4b56b62beeb1941ed79",
    "darwin-arm64":
      "4f9ce57bb69c419f1a94e88e0d2d5755b395f7926e34d99bf91bc8e084e27ae4",
    "darwin-amd64":
      "e0f74cde61699a33c6c3e35ffa0733e7aa6bbcfcd81dab7dbffaa3c98f6764eb",
  },
};

// Runs a program without a shell and returns what it printed. A failure carries
// the program's own words, never its input.
function run(program, args, input) {
  const result = spawnSync(program, args, {
    input,
    encoding: "utf8",
    windowsHide: true,
  });
  if (result.error || result.status !== 0) {
    throw new Error(
      `${path.basename(program)} failed: ${result.error ? result.error.message : result.stderr.trim()}`,
    );
  }
  return result.stdout;
}

// This system's name in kubeseal's file names.
function system(platform = process.platform, arch = process.arch) {
  const os = { win32: "windows", linux: "linux", darwin: "darwin" }[platform];
  const cpu = { x64: "amd64", arm64: "arm64" }[arch];
  const name = `${os}-${cpu}`;
  if (!KUBESEAL.sha256[name]) {
    throw new Error(`No kubeseal is pinned for ${platform} ${arch}.`);
  }
  return name;
}

// kubeseal's path: downloaded once, and its fingerprint checked every time.
async function kubeseal() {
  const name = system();
  const folder = path.join(TOOLS, `kubeseal-${KUBESEAL.version}`);
  const archive = path.join(
    folder,
    `kubeseal-${KUBESEAL.version}-${name}.tar.gz`,
  );
  fs.mkdirSync(folder, { recursive: true });
  if (!fs.existsSync(archive)) {
    console.log(`\nFetching kubeseal ${KUBESEAL.version} (25 MB, once)...`);
    const answer = await fetch(
      `https://github.com/bitnami-labs/sealed-secrets/releases/download/v${KUBESEAL.version}/${path.basename(archive)}`,
      { signal: AbortSignal.timeout(120_000) },
    );
    if (!answer.ok) throw new Error(`GitHub answered ${answer.status}.`);
    fs.writeFileSync(archive, Buffer.from(await answer.arrayBuffer()));
  }
  const actual = crypto
    .createHash("sha256")
    .update(fs.readFileSync(archive))
    .digest("hex");
  if (actual !== KUBESEAL.sha256[name]) {
    fs.rmSync(archive, { force: true });
    throw new Error(
      `${path.basename(archive)} is not the file it should be (SHA256 ${actual}). It was deleted.`,
    );
  }
  // tar is part of Windows, macOS and Linux. Run inside the folder, because a
  // drive letter in a path reads as a host name to some of them.
  const program = name.startsWith("windows") ? "kubeseal.exe" : "kubeseal";
  const unpacked = spawnSync("tar", ["-xzf", path.basename(archive), program], {
    cwd: folder,
    encoding: "utf8",
  });
  if (unpacked.error || unpacked.status !== 0) {
    throw new Error(`Could not unpack ${path.basename(archive)}.`);
  }
  return path.join(folder, program);
}

// openssl: on PATH, or the one that comes with Git for Windows.
function openssl() {
  const works = (program) =>
    spawnSync(program, ["version"], { windowsHide: true }).status === 0;
  if (works("openssl")) return "openssl";
  const git = spawnSync("git", ["--exec-path"], { encoding: "utf8" });
  const beside = path.resolve(
    (git.stdout || "").trim(),
    "../../../usr/bin/openssl.exe",
  );
  if (works(beside)) return beside;
  throw new Error("openssl was not found. Git for Windows brings it.");
}

// A key as the manifest the controller looks for: a TLS Secret with its label.
function keyManifest(cert, key, name) {
  return {
    apiVersion: "v1",
    kind: "Secret",
    type: "kubernetes.io/tls",
    metadata: {
      name,
      namespace: "kube-system",
      labels: { "sealedsecrets.bitnami.com/sealed-secrets-key": "active" },
    },
    data: {
      "tls.crt": Buffer.from(cert).toString("base64"),
      "tls.key": Buffer.from(key).toString("base64"),
    },
  };
}

// The keys on this machine, newest first; none yet is an empty list.
function savedKeys(file = KEY_FILE) {
  return fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf8")).items
    : [];
}

// Whether one of the keys on this machine belongs to the certificate in Git.
function keyFits(cert, keys) {
  const wanted = Buffer.from(cert.replace(/\r\n/g, "\n").trim());
  return keys.some((key) =>
    Buffer.from(
      Buffer.from(key.data["tls.crt"], "base64")
        .toString("utf8")
        .replace(/\r\n/g, "\n")
        .trim(),
    ).equals(wanted),
  );
}

// A new pair of halves. An older key is kept behind the new one: until the new
// locked secret is merged, a cluster still needs the old key to open the old one.
function newKey() {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "sealing-"));
  try {
    const key = path.join(folder, "tls.key");
    const cert = path.join(folder, "tls.crt");
    run(openssl(), [
      ...["req", "-x509", "-newkey", "rsa:4096", "-nodes", "-days", "3650"],
      ...["-subj", "/CN=agents-sandbox-sealed-secrets"],
      ...["-keyout", key, "-out", cert],
    ]);
    const certText = fs.readFileSync(cert, "utf8").replace(/\r\n/g, "\n");
    const made = keyManifest(
      certText,
      fs.readFileSync(key, "utf8"),
      `sealing-key-${new Date().toISOString().slice(0, 19).replace(/\D/g, "")}`,
    );
    const items = [made, ...savedKeys()];
    fs.mkdirSync(path.dirname(KEY_FILE), { recursive: true });
    fs.writeFileSync(
      KEY_FILE,
      `${JSON.stringify({ apiVersion: "v1", kind: "List", items }, null, 2)}\n`,
      { mode: 0o600 },
    );
    fs.writeFileSync(CERT, certText);
  } finally {
    fs.rmSync(folder, { recursive: true, force: true });
  }
}

// Locks a new random secret, and proves that the key here opens it.
async function seal() {
  const program = await kubeseal();
  const value = crypto.randomBytes(24).toString("hex");
  const secret = JSON.stringify({
    apiVersion: "v1",
    kind: "Secret",
    type: "Opaque",
    metadata: { ...SECRET, labels: { app: "sandbox-insights" } },
    data: { secret: Buffer.from(value).toString("base64") },
  });
  const locked = run(program, ["--cert", CERT, "--format", "yaml"], secret);
  if (locked.includes(value) || !/^kind: SealedSecret$/m.test(locked)) {
    throw new Error(
      "kubeseal did not give a sealed secret. Nothing was written.",
    );
  }

  // Opened again with the private key, in memory: the same value has to come out.
  const opened = JSON.parse(
    run(
      program,
      ["--recovery-unseal", "--recovery-private-key", KEY_FILE],
      locked,
    ),
  );
  if (Buffer.from(opened.data.secret, "base64").toString("utf8") !== value) {
    throw new Error(
      "The key does not open what was locked. Nothing was written.",
    );
  }

  const wave = '    argocd.argoproj.io/sync-wave: "-1"\n';
  fs.writeFileSync(
    SEALED,
    `# The secret the bank and the Insights service share, LOCKED. Safe in Git: only a
# cluster with the private key opens it (sealed-secrets/VERSION.md). Written by
# npm run k8s:seal; never edited by hand.
${withWave(locked.replace(/^---\n/, ""), wave)}`,
  );
}

// The locked secret with its place in the order things start in: after the
// namespace, before the bank (gitops/bank/kustomization.yaml).
function withWave(text, wave) {
  const at = "\nmetadata:\n";
  if (text.split(at).length < 2) {
    throw new Error("kubeseal's answer has no metadata.");
  }
  return text.replace(at, () => `${at}  annotations:\n${wave}`);
}

// Makes the key when asked, then the secret, and says what is left to do.
async function main(args) {
  const wantsKey = args.includes("--new-key");
  const unknown = args.filter((arg) => arg !== "--new-key");
  if (unknown.length) throw new Error(`Unknown option: ${unknown.join(" ")}`);

  if (wantsKey) {
    newKey();
    console.log(
      `\nA new key was made.\n  opens: gitops/.sealing-key/key.json (private: keep a copy of it, Git ignores it)\n  locks: sealed-secrets/cert.pem (goes into Git)`,
    );
  } else if (
    !fs.existsSync(CERT) ||
    !keyFits(fs.readFileSync(CERT, "utf8"), savedKeys())
  ) {
    throw new Error(
      "The private key for sealed-secrets/cert.pem is not on this machine.\nMake a new pair, and a new secret with it: npm run k8s:seal -- --new-key",
    );
  }
  await seal();
  updateChecksums();
  console.log(
    "\nA new secret was made, locked, and checked with the key.\n  gitops/bank/insights-secret.sealed.yaml (goes into Git)\n  gitops/bank/kustomization.yaml: its fingerprint, so the bank and Insights restart with it\n\nThe cluster gets it after it is merged to main.\n",
  );
}

// Run when called as a script; the tests and scripts/k8s-tf.js import the rest.
if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(`\n${error.message}\n`);
    process.exit(1);
  });
}

module.exports = {
  CERT,
  KEY_FILE,
  KUBESEAL,
  SEALED,
  SECRET,
  keyFits,
  keyManifest,
  savedKeys,
  system,
  withWave,
};
