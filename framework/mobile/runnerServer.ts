// A fresh test runner for one test: test-runner/server.js on a free port,
// with GitHub replaced by the stub inside it (TR_GITHUB_STUB), so a test can
// press Start run and nothing reaches a pipeline. It is ready in about a tenth
// of a second, so every test gets a runner of its own: its own accounts, runs
// and history, and its own sign-up limit (a runner takes 8 sign-ups from one
// address, then one every 20 seconds). framework/mobile/runnerApp.ts starts one
// for a phone test and stops it after; framework/runner/ownRunner.ts
// starts one for a test of the runner's website, and runners that stop and start
// again on one database.

// Child processes, files, waiting for an event, and paths.
import { spawn } from "node:child_process";
import fs from "node:fs";
import { once } from "node:events";
import path from "node:path";
// A free port, and waiting for the runner's ready line.
import { freePort } from "./bankServer";
import { RUNNER_READY, waitForReadyLine } from "../helpers/processReady";

// The repository, and this run's output folder: the runners' logs and their
// users files.
const ROOT = path.resolve(__dirname, "..", "..");
const OUT = path.join(ROOT, ".artifacts", "mobile");

// How long the runner may take to start. It never slows a start that works.
const START_TIMEOUT_MS = 30_000;

// Counts the runners of this worker, so each one's files have their own name.
let counter = 0;

// Starts test-runner/server.js and waits until it says it is ready. `settings`
// are its TR_* settings for this test, over the usual ones below; with a TR_PORT
// it listens there, for a runner that takes another one's place. `output` is
// what it has written to its log so far.
export async function startRunnerServer(
  settings: Record<string, string> = {},
): Promise<{
  baseURL: string;
  output: () => string;
  stop: () => Promise<void>;
}> {
  const port = settings.TR_PORT ? Number(settings.TR_PORT) : await freePort();
  const baseURL = `http://127.0.0.1:${port}`;
  counter += 1;
  const name = `runner-${process.pid}-${counter}`;
  fs.mkdirSync(OUT, { recursive: true });

  // This process's settings without any TR_* of the PC's own (a real GitHub
  // token must never reach a test's runner), then the test's.
  const env: NodeJS.ProcessEnv = Object.fromEntries(
    Object.entries(process.env).filter(([key]) => !key.startsWith("TR_")),
  );
  Object.assign(env, {
    TR_GITHUB_STUB: "1",
    TR_HOST: "127.0.0.1",
    TR_PORT: String(port),
    TR_SIGNUP_MODE: "open",
    TR_USERS_FILE: path.join(OUT, `${name}-users.json`),
    ...settings,
  });

  // Its output goes to a log file of its own, and is read as it comes, for the
  // line that says it is ready.
  const log = fs.createWriteStream(path.join(OUT, `${name}.log`));
  const child = spawn(
    process.execPath,
    [path.join("test-runner", "server.js")],
    { cwd: ROOT, env, stdio: ["ignore", "pipe", "pipe"] },
  );
  let output = "";
  for (const stream of [child.stdout, child.stderr]) {
    stream.pipe(log, { end: false });
    stream.on("data", (chunk) => (output += chunk));
  }
  child.once("exit", () => log.end());

  // Stops it and waits for it to be gone.
  const stop = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    child.kill();
    await once(child, "exit");
  };

  // Wait for the line it prints once it listens (no polling, no pause).
  try {
    await waitForReadyLine(
      child,
      RUNNER_READY,
      START_TIMEOUT_MS,
      "the test runner",
    );
  } catch (error) {
    await stop();
    throw error;
  }
  return { baseURL, output: () => output, stop };
}
