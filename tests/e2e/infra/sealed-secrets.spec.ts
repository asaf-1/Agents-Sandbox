// A file's fingerprint and a certificate, reading files, and asking git.
import { X509Certificate, createHash } from "node:crypto";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The locking script's own values and decisions.
import {
  KUBESEAL,
  SECRET,
  keyFits,
  keyManifest,
  withWave,
} from "../../../scripts/seal-secret.js";

// The guard on the secret Git holds locked (Sealed Secrets, 2026-12-27): what is in
// Git can only lock or is locked, the key that opens it never gets there, and the
// cluster opens it before the bank needs it. It only reads files: no cluster, no
// Docker, no network, and no key, which GitHub's runners don't have.
const SEALED = "gitops/bank/insights-secret.sealed.yaml";

test.describe("The secret in Git is locked (guard)", () => {
  // Upstream's file, and the tool that locks, which has to be the same version.
  test("the vendored controller is the release its notes name, and kubeseal is the same version", () => {
    expected(
      "controller.yaml's SHA256 and image version are the ones in VERSION.md; scripts/seal-secret.js pins that version of kubeseal with a SHA256 for each system",
    );
    const notes = readFileSync("sealed-secrets/VERSION.md", "utf8");
    const manifest = readFileSync("sealed-secrets/controller.yaml");
    const version = notes.match(/\| Version\s+\| `v(\d+\.\d+\.\d+)`/)?.[1];
    fact("version", version ?? "none");
    expect(
      createHash("sha256").update(manifest).digest("hex"),
      "the file is the one VERSION.md records",
    ).toBe(notes.match(/\| SHA256\s+\| `([0-9a-f]{64})`/)?.[1]);
    expect(manifest.toString("utf8"), "it runs that version").toContain(
      `sealed-secrets-controller:${version}\n`,
    );
    expect(KUBESEAL.version, "the same version locks").toBe(version);
    for (const [system, sha] of Object.entries(KUBESEAL.sha256)) {
      expect(sha, `${system}: a full SHA256`).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  // This repository is public: whoever has the private half has the secret.
  test("the private key is not in Git and cannot get there", () => {
    expected(
      "git tracks nothing in .sealing-key and ignores the folder; no tracked file of this feature holds a private key; the images leave it out",
    );
    const tracked = spawnSync("git", ["ls-files", "*.sealing-key*"], {
      encoding: "utf8",
    });
    fact("tracked key files", tracked.stdout.trim() || "none");
    expect(tracked.stdout.trim(), "git has no key").toBe("");
    expect(
      readFileSync(".gitignore", "utf8").split(/\r?\n/),
      "and never takes one",
    ).toContain("/gitops/.sealing-key/");
    expect(
      readFileSync(".dockerignore", "utf8").split(/\r?\n/),
      "the bank's image leaves the whole folder out",
    ).toContain("gitops");
    expect(
      readFileSync("k8s/tests/Dockerfile.dockerignore", "utf8").split(/\r?\n/),
      "the test image leaves it out",
    ).toContain("**/.sealing-key");

    for (const file of [
      SEALED,
      "sealed-secrets/cert.pem",
      "gitops/bank/kustomization.yaml",
      "sealed-secrets/VERSION.md",
    ]) {
      expect(readFileSync(file, "utf8"), `${file} holds no key`).not.toMatch(
        /PRIVATE KEY|tls\.key/,
      );
    }
    // The half that is in Git is a certificate, and it is still good to lock with.
    const cert = new X509Certificate(
      readFileSync("sealed-secrets/cert.pem", "utf8"),
    );
    fact("locks until", cert.validTo);
    expect(cert.subject, "our own certificate").toContain(
      "agents-sandbox-sealed-secrets",
    );
  });

  // The file ArgoCD applies: a SealedSecret for the Secret both services read.
  test("the file in Git is sealed, for the Secret the bank and Insights read", () => {
    expected(
      "one SealedSecret, sandbox-insights-secret in agents-playground, its only value encrypted; both Deployments read that name; ArgoCD's folder lists it",
    );
    const sealed = readFileSync(SEALED, "utf8");
    expect(sealed.match(/^kind: .*$/gm), "sealed, and nothing else").toEqual([
      "kind: SealedSecret",
    ]);
    expect(sealed, "no readable values").not.toMatch(/^\s*(data|stringData):/m);
    const value = sealed.match(/encryptedData:\s+secret: (\S+)/)?.[1] ?? "";
    fact("encrypted length", value.length);
    // An RSA 4096 lock alone is 512 bytes, about 680 characters of base64.
    expect(value.length, "really encrypted").toBeGreaterThan(680);

    const text = (file: string) => readFileSync(file, "utf8");
    expect(SECRET, "the name and place the lock holds for").toEqual({
      name: "sandbox-insights-secret",
      namespace: "agents-playground",
    });
    expect(sealed, "that name").toContain(`  name: ${SECRET.name}\n`);
    expect(sealed, "that namespace").toContain(
      `  namespace: ${SECRET.namespace}\n`,
    );
    for (const file of [
      "k8s/20-deployment.yaml",
      "k8s/25-insights-deployment.yaml",
    ]) {
      expect(text(file), `${file} reads it`).toContain(`name: ${SECRET.name}`);
    }
    expect(text("gitops/bank/kustomization.yaml"), "ArgoCD gets it").toContain(
      "  - insights-secret.sealed.yaml\n",
    );
  });

  // The bank reads the secret once, when it starts: started first, it would go on
  // without Insights and nothing would look wrong.
  test("the secret is opened before the bank starts", () => {
    expected(
      "sync waves: the namespace at -2, the sealed secret at -1, everything else after them",
    );
    const wave = (text: string) =>
      text.match(/argocd\.argoproj\.io\/sync-wave: "(-?\d+)"/)?.[1];
    const folder = readFileSync("gitops/bank/kustomization.yaml", "utf8");
    expect(wave(folder), "the namespace first").toBe("-2");
    expect(wave(readFileSync(SEALED, "utf8")), "then the secret").toBe("-1");
    expect(
      withWave("kind: X\nmetadata:\n  name: a\n", "    b: c\n"),
      "npm run k8s:seal writes the wave into each new file",
    ).toBe("kind: X\nmetadata:\n  annotations:\n    b: c\n  name: a\n");
  });

  // A cluster is rebuilt from nothing: a key it made itself would open nothing.
  test("the cluster uses our key, and a missing key is said before anything is built", () => {
    expected(
      "the controller makes no new keys; the key is labelled active in kube-system; keyFits() is true only for the certificate's own key; k8s:tf:up checks it first",
    );
    expect(
      readFileSync("sealed-secrets/kustomization.yaml", "utf8"),
      "no key of its own every 30 days",
    ).toContain("--key-renew-period=0");

    const mine = keyManifest("CERT A\n", "STAND-IN-KEY", "sealing-key-1");
    const older = keyManifest("CERT B\n", "STAND-IN-KEY", "sealing-key-0");
    expect(mine.metadata.namespace, "where the controller looks").toBe(
      "kube-system",
    );
    expect(mine.metadata.labels, "the label it looks for").toEqual({
      "sealedsecrets.bitnami.com/sealed-secrets-key": "active",
    });
    expect(keyFits("CERT A\r\n", [mine]), "Windows line ends too").toBe(true);
    expect(keyFits("CERT B", [mine, older]), "an older key still counts").toBe(
      true,
    );
    expect(keyFits("CERT C", [mine, older]), "another key does not").toBe(
      false,
    );
    expect(keyFits("CERT A", []), "no key on this machine").toBe(false);

    const up = readFileSync("scripts/k8s-tf.js", "utf8").match(
      /^function up\(\) \{[\s\S]*?^\}/m,
    )?.[0] as string;
    expect(up.indexOf("haveKeyOrStop()"), "checked").toBeGreaterThan(-1);
    expect(up.indexOf("haveKeyOrStop()"), "before Terraform").toBeLessThan(
      up.indexOf("apply "),
    );
  });

  // The value is made, locked and forgotten.
  test("the locking script shows the secret to nobody", () => {
    expected(
      "no message holds the value or a key; the value goes to kubeseal on its input, never on a command line; only the locked text is written",
    );
    const code = readFileSync("scripts/seal-secret.js", "utf8");
    const messages = [
      ...code.matchAll(/(?:console\.\w+|new Error)\(([\s\S]*?)\);/g),
    ].map((m) => m[1]);
    fact("messages", messages.length);
    expect(messages.length, "the messages were found").toBeGreaterThan(8);
    for (const message of messages) {
      expect(message, "no value in a message").not.toMatch(
        /\$\{(value|secret|locked|opened|made|items)\b/,
      );
    }
    expect(code, "on the input").toContain(
      'run(program, ["--cert", CERT, "--format", "yaml"], secret)',
    );
    const written = [...code.matchAll(/writeFileSync\(\s*(\w+),/g)].map(
      (m) => m[1],
    );
    expect(written.sort(), "the files it writes").toEqual([
      "CERT",
      "KEY_FILE",
      "SEALED",
      "archive",
    ]);
  });
});
