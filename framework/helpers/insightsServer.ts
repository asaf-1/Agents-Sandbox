// Node's child processes, a socket (to find a free port), the server's address
// type, waiting for an event, random bytes, and paths.
import { spawn } from "node:child_process";
import { createServer, type AddressInfo } from "node:net";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import path from "node:path";
// A web server and a client, for the gate below.
import http from "node:http";
// Waits for the service's ready line.
import { INSIGHTS_READY, waitForReadyLine } from "./processReady";

// The Insights service (services/insights/server.js) on a port of its own, for
// a test (md/plans/insights-service-plan.md, Part 1). Each start gets a fresh
// random secret, so no secret is ever written down. The test stops it when
// done.

// The service's folder.
const SERVICE_DIR = path.resolve(__dirname, "..", "..", "services", "insights");

// How long the service may take to start. It has no database, so it is quick.
const START_TIMEOUT_MS = 15_000;

// A port the system says is free. Never a fixed one (see bankServer.ts: Node's
// fetch refuses some ports outright).
async function freePort(): Promise<number> {
  const probe = createServer();
  await new Promise<void>((resolve) => probe.listen(0, "127.0.0.1", resolve));
  const { port } = probe.address() as AddressInfo;
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

// A running service: where it listens, the secret it expects, what it has
// printed so far, and its stop.
export type InsightsServer = {
  baseURL: string;
  port: number;
  secret: string;
  output: () => string;
  stop: () => Promise<void>;
};

// Starts the service with a new secret and waits until it says it listens. HOST is
// 127.0.0.1 unless defaultHost is set, which leaves HOST out so the service
// picks its own default (the guard in tests/e2e/infra/insights-service.spec.ts).
export async function startInsightsServer({
  defaultHost = false,
}: { defaultHost?: boolean } = {}): Promise<InsightsServer> {
  const port = await freePort();
  const baseURL = `http://127.0.0.1:${port}`;
  const secret = randomBytes(24).toString("hex");
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    INSIGHTS_SECRET: secret,
    HOST: "127.0.0.1",
  };
  if (defaultHost) delete env.HOST;
  const child = spawn(process.execPath, ["server.js", String(port)], {
    cwd: SERVICE_DIR,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  // Its output, kept for the error if it never starts.
  let output = "";
  child.stdout.on("data", (chunk) => (output += chunk));
  child.stderr.on("data", (chunk) => (output += chunk));

  // Stops it and waits for it to be gone.
  const stop = async () => {
    if (child.exitCode !== null || child.signalCode !== null) return;
    child.kill();
    await once(child, "exit");
  };

  // Wait for the line it prints once it listens (no polling, no pause), then
  // check its health once.
  try {
    await waitForReadyLine(
      child,
      INSIGHTS_READY,
      START_TIMEOUT_MS,
      "the insights service",
    );
    const response = await fetch(`${baseURL}/health/live`);
    if (!response.ok) {
      throw new Error(
        `the insights service answered ${response.status} once ready:\n${output.slice(-800)}`,
      );
    }
  } catch (error) {
    await stop();
    throw error;
  }
  return { baseURL, port, secret, output: () => output, stop };
}

// Runs the service with these settings, expecting it to refuse to start, and
// says how it ended: its exit code and what it printed.
export async function insightsStartRefusal(
  settings: Record<string, string>,
): Promise<{ code: number | null; output: string }> {
  const port = await freePort();
  const env: NodeJS.ProcessEnv = { ...process.env, HOST: "127.0.0.1" };
  delete env.INSIGHTS_SECRET;
  Object.assign(env, settings);
  const child = spawn(process.execPath, ["server.js", String(port)], {
    cwd: SERVICE_DIR,
    env,
    stdio: ["ignore", "pipe", "pipe"],
  });
  let output = "";
  // A service that did start (the bug the test looks for) is stopped the
  // moment it says it listens, so the test fails on the exit code at once.
  const onData = (chunk: Buffer) => {
    output += chunk;
    if (INSIGHTS_READY.test(output)) child.kill();
  };
  child.stdout.on("data", onData);
  child.stderr.on("data", onData);
  // The upper bound only, for a service that hangs without a word.
  const timer = setTimeout(() => child.kill(), 5_000);
  const [code] = (await once(child, "exit")) as [number | null];
  clearTimeout(timer);
  return { code, output };
}

// What the gate does with a call from the bank.
//
//   forward  passes it to the service and its answer back (the normal case)
//   hang     never answers, like a service waking up on Render
//   drop     closes the connection at once, like a service that is down
//   fail     answers 500, like a service with a bug
export type InsightsGateMode = "forward" | "hang" | "drop" | "fail";

// A gate between a bank and the service, so one test bank can see the service
// working, slow, down or broken, without starting a second bank (each bank
// starts its own PGlite, about 1 GB). The bank's INSIGHTS_URL points here.
export type InsightsGate = {
  baseURL: string;
  setMode: (mode: InsightsGateMode) => void;
  stop: () => Promise<void>;
};

// Starts a gate in front of the service at `target`, forwarding to begin with.
export async function startInsightsGate(target: string): Promise<InsightsGate> {
  let mode: InsightsGateMode = "forward";
  const server = http.createServer((request, response) => {
    if (mode === "hang") return;
    if (mode === "drop") {
      request.socket.destroy();
      return;
    }
    if (mode === "fail") {
      response.writeHead(500, { "content-type": "application/json" });
      response.end('{"code":"SERVER_ERROR","message":"Something went wrong."}');
      return;
    }
    // Forward: the same method, path, headers and body, and the answer back.
    const upstream = http.request(
      new URL(request.url ?? "/", target),
      { method: request.method, headers: request.headers },
      (answer) => {
        response.writeHead(answer.statusCode ?? 502, answer.headers);
        answer.pipe(response);
      },
    );
    upstream.on("error", () => {
      if (!response.headersSent) response.writeHead(502);
      response.end();
    });
    request.pipe(upstream);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address() as AddressInfo;
  return {
    baseURL: `http://127.0.0.1:${port}`,
    setMode: (next) => {
      mode = next;
    },
    stop: async () => {
      // A hanging call would keep the server open for good.
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
