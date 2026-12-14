// Starts the app server as a child process, and waits for the moment it says
// it is ready (no polling and no pause: the iron rule against flaky tests,
// 2026-12-13).
const { spawn } = require("child_process");
const { once } = require("events");
const { waitForReadyLine, BANK_READY } = require("../ready-line");

// Whether the server at this address answers the bank's ready check (it
// answers 200 once the bank's database is up, bank/health.js).
async function isHealthy(baseUrl) {
  // No answer, or anything but 200, counts as not ready.
  try {
    const response = await fetch(new URL("/api/bank/health/ready", baseUrl));
    return response.ok;
  } catch {
    return false;
  }
}

// Make sure the app runs locally, starting it when it does not. Returns a
// stop() for whoever started it.
async function ensureLocalServer(options = {}) {
  // The address, folder and time limit, with defaults.
  const baseUrl = options.baseUrl || "http://127.0.0.1:4173";
  const cwd = options.cwd || process.cwd();
  const timeoutMs = options.timeoutMs || 30000;

  // Already running: use it, and leave it running afterwards.
  if (await isHealthy(baseUrl)) {
    return {
      started: false,
      stop: async () => undefined,
    };
  }

  // Start the server on port 4173; its output is read only for the line it
  // prints once it is ready.
  const child = spawn(process.execPath, ["server.js", "4173"], {
    cwd,
    stdio: ["ignore", "pipe", "pipe"],
  });
  // Keep reading after that line, so a full pipe never stalls it.
  child.stdout.resume();
  child.stderr.resume();

  // Wait for its ready line (or the time limit; a server that stops first
  // fails at once), then check its ready answer once.
  try {
    await waitForReadyLine(child, BANK_READY, timeoutMs, "the local server");
    if (!(await isHealthy(baseUrl))) {
      throw new Error(`the local server at ${baseUrl} is not ready`);
    }
  } catch (error) {
    child.kill("SIGTERM");
    throw new Error(
      `Timed out waiting for the local server at ${baseUrl}: ${error.message}`,
    );
  }

  // Stops the server this call started, and waits until it has exited.
  const stop = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    child.kill("SIGTERM");
    await once(child, "exit");
  };

  // Started here, so the caller stops it when done.
  return {
    started: true,
    stop,
  };
}

// What the bug-report scripts use.
module.exports = {
  ensureLocalServer,
};
