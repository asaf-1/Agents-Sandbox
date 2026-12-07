// The Insights service (md/plans/insights-service-plan.md, Part 1): works out
// a customer's spending statistics for the bank. It has no screens, keeps no
// data and never sees a session; only the bank calls it, with a shared secret.
//
//   GET  /health/live   running? No secret, never anything else.
//   POST /v1/insights   { month, transactions } -> the statistics (insights.js);
//                       the bank may add faults: [...], the planted faults
//                       armed for its caller (insights.js, FAULTS)
//
// Zero npm packages: only Node's own http and crypto, so its image needs no
// npm ci. Settings come from the environment:
//
//   INSIGHTS_SECRET  required, at least 16 characters; the bank sends it as
//                    "Authorization: Bearer <secret>"
//   HOST             default 127.0.0.1, so it is never reachable from another
//                    machine unless a deploy says so (k8s and Render set 0.0.0.0)
//   PORT             default 4175 (4173 is the site, 4174 k6); the first
//                    argument wins, as with the bank: node server.js 4180

// Node's web server and hashing, and the counting itself.
const http = require("node:http");
const crypto = require("node:crypto");
const { InvalidInputError, insights } = require("./insights");

// The largest body accepted: 20,000 rows (MAX_ROWS) of about 260 bytes as the
// bank sends them, with room. 2 MB held only about 8,000 (measured
// 2026-12-07), fewer than two full statements.
const MAX_BODY_BYTES = 8 * 1024 * 1024;
// The shortest secret accepted.
const MIN_SECRET_LENGTH = 16;

// Every answer is JSON, never cached, never sniffed as something else.
function send(response, status, payload, extraHeaders = {}) {
  const body = JSON.stringify(payload);
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(body),
    "Cache-Control": "no-store",
    "X-Content-Type-Options": "nosniff",
    ...extraHeaders,
  });
  response.end(body);
}

// A plain error: a stable code and a sentence, never a stack.
function fail(response, status, code, message, extra = {}, headers = {}) {
  send(response, status, { code, message, ...extra }, headers);
}

// The secret as a fixed-length digest, so comparing two of them takes the
// same time whatever their length or how many characters match.
function digest(value) {
  return crypto.createHash("sha256").update(String(value)).digest();
}

// Whether the request carries the bank's secret.
function authorized(request, secretDigest) {
  const header = String(request.headers.authorization || "");
  const match = /^Bearer (.+)$/.exec(header);
  if (!match) return false;
  return crypto.timingSafeEqual(digest(match[1]), secretDigest);
}

// Reads the body up to the limit. Resolves with the text, or with null when
// it grew past the limit (the rest is drained and dropped).
function readBody(request) {
  return new Promise((resolve, reject) => {
    const declared = Number(request.headers["content-length"]);
    if (Number.isFinite(declared) && declared > MAX_BODY_BYTES) {
      request.resume();
      request.on("end", () => resolve(null));
      return;
    }
    const chunks = [];
    let size = 0;
    let tooBig = false;
    request.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) tooBig = true;
      if (!tooBig) chunks.push(chunk);
    });
    request.on("end", () =>
      resolve(tooBig ? null : Buffer.concat(chunks).toString("utf8")),
    );
    request.on("error", reject);
  });
}

// One request.
async function handle(request, response, secretDigest) {
  const { pathname } = new URL(request.url, "http://insights.local");

  if (pathname === "/health/live") {
    if (request.method !== "GET") {
      return fail(
        response,
        405,
        "METHOD_NOT_ALLOWED",
        "Use GET.",
        {},
        { Allow: "GET" },
      );
    }
    return send(response, 200, { status: "live" });
  }

  if (pathname === "/v1/insights") {
    if (request.method !== "POST") {
      return fail(
        response,
        405,
        "METHOD_NOT_ALLOWED",
        "Use POST.",
        {},
        { Allow: "POST" },
      );
    }
    // The secret before anything else, so a caller without it learns nothing.
    if (!authorized(request, secretDigest)) {
      request.resume();
      return fail(
        response,
        401,
        "NOT_AUTHORIZED",
        "Send the shared secret as Authorization: Bearer <secret>.",
        {},
        { "WWW-Authenticate": "Bearer" },
      );
    }
    const type = String(request.headers["content-type"] || "");
    if (!type.toLowerCase().startsWith("application/json")) {
      request.resume();
      return fail(response, 415, "UNSUPPORTED_MEDIA_TYPE", "Send JSON.");
    }
    const text = await readBody(request);
    if (text === null) {
      return fail(
        response,
        413,
        "BODY_TOO_LARGE",
        `Send at most ${MAX_BODY_BYTES} bytes.`,
      );
    }
    let body;
    try {
      body = JSON.parse(text);
    } catch {
      return fail(response, 400, "INVALID_JSON", "The body is not valid JSON.");
    }
    try {
      return send(response, 200, insights(body));
    } catch (error) {
      if (error instanceof InvalidInputError) {
        return fail(response, 400, "INVALID_INPUT", error.message, {
          errors: error.errors,
        });
      }
      throw error;
    }
  }

  return fail(response, 404, "NOT_FOUND", "There's nothing at this address.");
}

// Starts the service, or refuses without a usable secret.
function start() {
  const secret = String(process.env.INSIGHTS_SECRET || "");
  if (secret.length < MIN_SECRET_LENGTH) {
    console.error(
      `insights: refusing to start: set INSIGHTS_SECRET to at least ${MIN_SECRET_LENGTH} characters.`,
    );
    process.exit(1);
  }
  const secretDigest = digest(secret);
  const host = process.env.HOST || "127.0.0.1";
  const port = Number(process.argv[2] || process.env.PORT || 4175);

  const server = http.createServer((request, response) => {
    handle(request, response, secretDigest).catch((error) => {
      // Logged here for whoever runs it; the caller gets a plain sentence.
      console.error("insights: unexpected error:", error);
      if (!response.headersSent) {
        fail(response, 500, "SERVER_ERROR", "Something went wrong.");
      } else {
        response.destroy();
      }
    });
  });
  // A slow or stuck client can't hold a connection open for long.
  server.requestTimeout = 10_000;
  server.headersTimeout = 10_000;

  server.listen(port, host, () => {
    console.log(`insights: listening on http://${host}:${port}`);
  });

  // Stop cleanly when the host asks (Kubernetes, Render, Ctrl+C).
  for (const signal of ["SIGTERM", "SIGINT"]) {
    process.on(signal, () => server.close(() => process.exit(0)));
  }
}

start();
