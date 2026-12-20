// Waits for a program a test started to say it is ready, by the line it
// prints, never by the clock: the iron rule against flaky tests (2026-12-13)
// bans sleeps and polling loops. It resolves the moment the line arrives,
// rejects at once if the program exits first, and gives up only after
// `timeoutMs`, a deadline that never slows a run that works. No Playwright
// import, so the phone tests (framework/mobile/) use it too.

// The child process type.
import type { ChildProcess } from "node:child_process";

// Waits until the program prints a line matching `ready`, on stdout or
// stderr. Returns everything it printed until then. `what` names it in the
// error ("the bank server").
export function waitForReadyLine(
  child: ChildProcess,
  ready: RegExp,
  timeoutMs: number,
  what: string,
): Promise<string> {
  return new Promise((resolve, reject) => {
    let output = "";

    // Stops listening, then answers once.
    const finish = (error?: Error) => {
      clearTimeout(deadline);
      child.stdout?.off("data", onData);
      child.stderr?.off("data", onData);
      child.off("exit", onExit);
      if (error) reject(error);
      else resolve(output);
    };

    // Each piece of output: ready as soon as the line is there.
    const onData = (chunk: Buffer | string) => {
      output += String(chunk);
      if (ready.test(output)) finish();
    };

    // The program stopped before it was ready.
    const onExit = (code: number | null, signal: NodeJS.Signals | null) => {
      finish(
        new Error(
          `${what} exited while starting (code ${code}${signal ? `, ${signal}` : ""}):\n${output.slice(-800)}`,
        ),
      );
    };

    // The upper bound only: a working start answers long before it.
    const deadline = setTimeout(() => {
      finish(
        new Error(
          `${what} did not start in ${timeoutMs / 1000} s:\n${output.slice(-800)}`,
        ),
      );
    }, timeoutMs);

    child.stdout?.on("data", onData);
    child.stderr?.on("data", onData);
    child.once("exit", onExit);
  });
}

// The line the bank prints once its database is ready and its port is open
// (server.js, after bank.start()).
export const BANK_READY = /running at http:\/\//;

// The line the Insights service prints once it listens
// (services/insights/server.js).
export const INSIGHTS_READY = /insights: listening on http:\/\//;

// The line the test runner prints once it listens (test-runner/server.js).
export const RUNNER_READY = /test runner UI on http:\/\//;
