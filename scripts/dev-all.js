#!/usr/bin/env node

// Strict mode for the whole file.
"use strict";

// npm run dev:all: the bank and the Insights service together, for a local look
// (md/plans/insights-service-plan.md, 4.1). npm run dev starts only the bank,
// whose Insights page then says "isn't set up on this server".
//
//   the Insights service  http://127.0.0.1:4175 (only the bank calls it)
//   the bank              as npm run dev: http://127.0.0.1:4173, or $PORT
//
// The two share a secret made new on every start, so none is written down.
// Ctrl+C stops both, and if one of them stops, the other is stopped too. Like
// npm run dev, it serves the pages as last built (npm run build).

// Starting Node programs, random bytes, and paths.
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const path = require("node:path");

// The repository root, where server.js is.
const ROOT = path.join(__dirname, "..");
// The service's port (4173 is the bank's, 4174 k6's).
const INSIGHTS_PORT = 4175;
// The secret the two share, for this run only.
const secret = crypto.randomBytes(24).toString("hex");

// The running servers, and whether a stop has begun.
const children = [];
let stopping = false;

// Stops every server, then exits with this code.
function stopAll(code) {
  if (stopping) return;
  stopping = true;
  for (const child of children) {
    if (child.exitCode === null && child.signalCode === null) child.kill();
  }
  process.exitCode = code;
}

// Starts one Node program with these settings, its output in this terminal.
function start(name, args, cwd, settings) {
  const child = spawn(process.execPath, args, {
    cwd,
    env: { ...process.env, ...settings },
    stdio: "inherit",
  });
  // One stopping by itself stops the other, and says which.
  child.on("exit", (code, signal) => {
    if (stopping) return;
    console.error(
      `\n${name} stopped (${signal || `exit ${code}`}), so the other server is stopped too.`,
    );
    stopAll(code || 1);
  });
  children.push(child);
}

// The service on 127.0.0.1 only, then the bank pointed at it.
start(
  "The Insights service",
  ["server.js", String(INSIGHTS_PORT)],
  path.join(ROOT, "services", "insights"),
  { HOST: "127.0.0.1", INSIGHTS_SECRET: secret },
);
start("The bank", ["server.js"], ROOT, {
  INSIGHTS_URL: `http://127.0.0.1:${INSIGHTS_PORT}`,
  INSIGHTS_SECRET: secret,
});

// Ctrl+C, or the terminal closing, stops both.
for (const signal of ["SIGINT", "SIGTERM"]) {
  process.on(signal, () => stopAll(0));
}
