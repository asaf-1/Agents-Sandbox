import { defineConfig } from "@playwright/test";
// Builds the paths below from the repository root.
import path from "node:path";

// The GitOps tests: `npm run k8s:gitops:test`, on this PC, with the local cluster
// up (`npm run k8s:tf:up`).
//
// A separate config, outside tests/e2e, so the normal suite, the pull request
// gate and the canaries never run them: they need a cluster with ArgoCD in it,
// which nothing on GitHub starts.
//
// No browser and no server of the bank: every test talks to the cluster.

// The repository root, one folder up from config/. Every path below starts
// here.
const ROOT = path.resolve(__dirname, "..");

export default defineConfig({
  testDir: path.join(ROOT, "tests/gitops"),
  tsconfig: path.join(ROOT, "tsconfig.json"),
  outputDir: path.join(ROOT, ".artifacts/gitops-test-results"),
  // All at once: each test has an app, a Git and a namespace of its own.
  fullyParallel: true,
  workers: 4,
  forbidOnly: !!process.env.CI,
  retries: 0,
  // Several waits one after the other, each with two minutes of its own at most.
  timeout: 300_000,
  reporter: [["list"]],
  use: {
    trace: "off",
    screenshot: "off",
    video: "off",
  },
});
