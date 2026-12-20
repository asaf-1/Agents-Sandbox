// A fresh Sandbox Bank for one run of the phone tests: server.js on a free
// port, on PGlite in memory (DATABASE_URL is removed, so Neon is never
// touched), the same way framework/helpers/bankServer.ts and
// framework/python/bank_server.py start one. Its output goes to
// .artifacts/mobile/bank.log. framework/mobile/wdio.conf.ts starts it before
// the tests and stops it after. A test that needs a bank set up its own way
// (tests/mobile/app-version.spec.ts: a bank that serves only newer apps)
// starts a second one with its own settings and log, and stops it itself.

// Child processes, a socket (to find a free port), files, waiting for an
// event, and paths.
import { spawn } from "node:child_process";
import { createServer, type AddressInfo } from "node:net";
import fs from "node:fs";
import { once } from "node:events";
import path from "node:path";
// Waits for the bank's ready line (shared with the Playwright helpers).
import { BANK_READY, waitForReadyLine } from "../helpers/processReady";

// The repository, where server.js is, and this run's output folder.
const ROOT = path.resolve(__dirname, "..", "..");
const OUT = path.join(ROOT, ".artifacts", "mobile");

// How long the bank may take to start (PGlite, the migrations, the demo data).
const START_TIMEOUT_MS = 60_000;

// A port the system says is free, never a fixed one.
export async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const { port } = probe.address() as AddressInfo;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

// Starts server.js and waits until the bank says it is ready. `settings` are
// added to its environment; `logName` is its log file in .artifacts/mobile/.
export async function startBankServer({
  settings = {},
  logName = "bank.log",
}: { settings?: Record<string, string>; logName?: string } = {}): Promise<{
  baseURL: string;
  port: number;
  stop: () => Promise<void>;
}> {
  const port = await freePort();
  const baseURL = `http://127.0.0.1:${port}`;
  // This process's settings, minus the database and tracing, on 127.0.0.1,
  // plus the caller's own.
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    HOST: "127.0.0.1",
    ...settings,
  };
  delete env.DATABASE_URL;
  delete env.OTEL_EXPORTER_OTLP_ENDPOINT;

  // Its output goes to a log file for this run, and is read as it comes, for
  // the line that says it is ready.
  fs.mkdirSync(OUT, { recursive: true });
  const log = fs.createWriteStream(path.join(OUT, logName));
  const child = spawn(process.execPath, ["server.js", String(port)], {
    cwd: ROOT,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  child.stdout.pipe(log, { end: false });
  child.stderr.pipe(log, { end: false });
  child.once("exit", () => log.end());

  // Stops it and waits for it to be gone.
  const stop = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    child.kill();
    await once(child, "exit");
  };

  // Wait for the line it prints once it is ready (no polling, no pause), then
  // check once that the bank answers.
  try {
    await waitForReadyLine(child, BANK_READY, START_TIMEOUT_MS, "the bank");
    const response = await fetch(`${baseURL}/api/bank/status`);
    if (!response.ok) {
      throw new Error(`the bank answered ${response.status} once ready`);
    }
  } catch (error) {
    await stop();
    throw new Error(
      `${(error as Error).message}\n(full log: .artifacts/mobile/${logName})`,
    );
  }
  return { baseURL, port, stop };
}
