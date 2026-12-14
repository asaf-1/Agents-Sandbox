"use strict";

// Waits for a program a script started to say it is ready, by the line it
// prints, never by the clock: the iron rule against flaky tests (2026-12-13)
// bans sleeps and polling loops. It resolves the moment the line arrives,
// rejects at once if the program exits first, and gives up only after
// `timeoutMs`, a deadline that never slows a start that works. The same idea
// as framework/helpers/processReady.ts, for the plain-JavaScript scripts.

// Waits until `child` prints a line matching `ready` on stdout or stderr.
// Returns everything it printed until then. `what` names it in the error.
function waitForReadyLine(child, ready, timeoutMs, what) {
  return new Promise((resolve, reject) => {
    let output = "";

    // Stops listening, then answers once.
    const finish = (error) => {
      clearTimeout(deadline);
      if (child.stdout) child.stdout.off("data", onData);
      if (child.stderr) child.stderr.off("data", onData);
      child.off("exit", onExit);
      if (error) reject(error);
      else resolve(output);
    };

    // Each piece of output: ready as soon as the line is there.
    const onData = (chunk) => {
      output += String(chunk);
      if (ready.test(output)) finish();
    };

    // The program stopped before it was ready.
    const onExit = (code, signal) =>
      finish(
        new Error(
          `${what} exited while starting (code ${code}${signal ? `, ${signal}` : ""}):\n${output.slice(-800)}`,
        ),
      );

    // The upper bound only.
    const deadline = setTimeout(
      () =>
        finish(
          new Error(
            `${what} did not start in ${timeoutMs / 1000} s:\n${output.slice(-800)}`,
          ),
        ),
      timeoutMs,
    );

    if (child.stdout) child.stdout.on("data", onData);
    if (child.stderr) child.stderr.on("data", onData);
    child.once("exit", onExit);
  });
}

// The line the bank prints once its database is ready and its port is open
// (server.js, after bank.start()).
const BANK_READY = /running at http:\/\//;

module.exports = { waitForReadyLine, BANK_READY };
