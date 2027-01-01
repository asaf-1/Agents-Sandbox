// Node's crypto, for request ids.
const crypto = require("crypto");
// The database, its migrations, the starter money, the API routes, the demo
// data and the shop's catalogue.
const { createDatabase } = require("./db");
const { runMigrations } = require("./migrate");
const { ensureStarterAccounts, seedDemoMoney } = require("./money");
const { createRoutes } = require("./routes");
const { seedDemoAccounts, seedDemoBillsAndLoans } = require("./seed");
const shop = require("./shop");
// Tracing: off unless OTEL_EXPORTER_OTLP_ENDPOINT is set (see tracing.js).
const tracing = require("./tracing");
// The limits a visitor is held to, stated on /api/bank/status.
const { describeLimits } = require("./limits");
// The shared security headers.
const security = require("../security-headers");
// The bank's own health checks: live here, ready in routes.js.
const health = require("./health");
// The oldest phone app version the bank serves, and the check of each call's.
const { OLDEST_APP_VERSION, checkAppVersion } = require("./appVersion");

// A request id a caller may send in X-Request-Id: 8 to 64 letters, digits,
// dots, dashes or underscores. Anything else is replaced with a new one.
const REQUEST_ID = /^[A-Za-z0-9._-]{8,64}$/;

// The test hook that closes the database, so a test can watch the ready check
// fail for real. It exists only when BANK_TEST_HOOKS is "true", which only the
// short-lived server in tests/backend/api/api-bank-health.spec.ts sets; on Render,
// in the cluster and in the suite's own server the address answers 404.
const TEST_HOOKS = process.env.BANK_TEST_HOOKS === "true";
const CLOSE_DATABASE = "/api/bank/test/close-database";

// The test hook that makes a product of a test's own (shop.createTestProduct),
// so no two tests share one. Off on the live site: Render sets NODE_ENV to
// production (render.yaml), and there the address answers 404, so visitors
// can't fill the database with products. On the PC, in CI, in Docker and in
// the cluster it is on, because the tests that run there need it.
const TEST_PRODUCTS = process.env.NODE_ENV !== "production";
const TEST_PRODUCTS_PATH = "/api/bank/test/products";

// What a test may ask for. Each field is optional; the defaults make an
// ordinary product with 10 in stock.
const TEST_PRODUCT_DEFAULTS = {
  category: shop.CATEGORIES[0],
  listPriceCents: 12_345,
  stock: 10,
  status: "Available",
};

// Reads a small JSON body (up to 16 KB); null when it is not a JSON object.
async function readSmallJson(request) {
  let text = "";
  for await (const chunk of request) {
    text += chunk;
    if (text.length > 16_384) {
      return null;
    }
  }
  try {
    const body = JSON.parse(text || "{}");
    return body && typeof body === "object" && !Array.isArray(body)
      ? body
      : null;
  } catch {
    return null;
  }
}

// Checks a test product request: the field errors, and the product to make.
function checkTestProduct(body) {
  const errors = {};
  const product = { ...TEST_PRODUCT_DEFAULTS, ...body };
  if (
    typeof product.runKey !== "string" ||
    !/^[A-Za-z0-9._-]{1,120}$/.test(product.runKey) ||
    product.runKey === "global"
  ) {
    errors.runKey = "a run key of the test's own (letters, digits, . _ -)";
  }
  if (
    product.name !== undefined &&
    (typeof product.name !== "string" || product.name.length > 80)
  ) {
    errors.name = "up to 80 characters";
  }
  if (!shop.CATEGORIES.includes(product.category)) {
    errors.category = `one of ${shop.CATEGORIES.join(", ")}`;
  }
  if (
    !Number.isSafeInteger(product.listPriceCents) ||
    product.listPriceCents < 1 ||
    product.listPriceCents > 100_000_000
  ) {
    errors.listPriceCents = "a whole number of cents, 1 to 100,000,000";
  }
  if (
    !Number.isSafeInteger(product.stock) ||
    product.stock < 0 ||
    product.stock > shop.MAX_STOCK
  ) {
    errors.stock = `a whole number, 0 to ${shop.MAX_STOCK}`;
  }
  if (!["Available", "Backordered"].includes(product.status)) {
    errors.status = "Available or Backordered";
  }
  return { errors, product };
}

// One JSON answer, with the shared security headers and no caching.
function answerJson(request, response, status, body) {
  response.writeHead(
    status,
    security.headersFor("api", {
      request,
      extra: {
        "Cache-Control": "no-store",
        "Content-Type": "application/json; charset=utf-8",
      },
    }),
  );
  response.end(JSON.stringify(body));
}

// Sandbox Bank's back end, mounted by server.js at /api/bank/*. start()
// connects the database, brings its tables up to date and adds the demo
// accounts and their money; server.js only opens its port once that has
// worked. getFlags(request, url) returns the planted-bug flags for the
// request's runKey (server.js owns the flag store).
function createBank({ getFlags, getRunKey } = {}) {
  // Set by start(); until then every request gets "starting".
  let db = null;
  let handler = null;

  return {
    // Connect, bring the tables up to date, add the demo data, then build the
    // routes.
    async start() {
      // Tracing first, so the database can be wrapped. With tracing off,
      // wrapDatabase hands the database back unchanged.
      const traced = tracing.start();
      db = tracing.wrapDatabase(await createDatabase());
      const migrations = await runMigrations(db);
      await seedDemoAccounts(db);
      await seedDemoMoney(db);
      await seedDemoBillsAndLoans(db);
      await ensureStarterAccounts(db);
      await shop.seedShopProducts(db);
      handler = createRoutes(
        db,
        {
          database: db.kind,
          migrations: migrations.applied,
          limits: describeLimits(),
          oldestAppVersion: OLDEST_APP_VERSION,
        },
        getFlags,
        getRunKey,
      );
      // Say which database is in use.
      console.log(
        db.kind === "postgres"
          ? "Sandbox Bank database: Postgres (DATABASE_URL)"
          : "Sandbox Bank database: PGlite in memory (resets on restart)",
      );
      // Say where the spans go, only when tracing is on.
      if (traced) {
        console.log(
          `Sandbox Bank tracing: on, sending to ${process.env.OTEL_EXPORTER_OTLP_ENDPOINT}`,
        );
      }
    },

    // Answers one /api/bank request.
    async handle(request, response, requestUrl) {
      // Every answer carries a request id: the caller's own, when it sent a
      // sensible one, or a new one. The audit log and the server's error lines
      // carry the same id, so one request can be followed end to end.
      const incoming = String(request.headers["x-request-id"] || "");
      request.requestId = REQUEST_ID.test(incoming)
        ? incoming
        : crypto.randomUUID();
      response.setHeader("X-Request-Id", request.requestId);

      // With tracing on, the rest of the request runs inside one span (and
      // its queries inside that); with it off, it just runs.
      await tracing.traceRequest(request, response, requestUrl, async () => {
        const path = requestUrl.pathname.replace(/\/+$/, "");
        // The bank is running: answered first, even while it starts, and
        // without the database (bank/health.js).
        if (path === health.LIVE && request.method === "GET") {
          answerJson(request, response, 200, health.liveAnswer());
          return;
        }
        // Still starting: 503 with a "try again" message.
        if (!handler) {
          answerJson(request, response, 503, {
            code: "STARTING",
            message: "The bank is starting. Try again in a moment.",
          });
          return;
        }
        // A phone app older than the bank serves: 426, before any route
        // (bank/appVersion.js). Calls without X-App-Version pass untouched.
        const refusal = checkAppVersion(request, path);
        if (refusal) {
          answerJson(request, response, refusal.status, refusal.body);
          return;
        }
        // The test hook, only with BANK_TEST_HOOKS=true: closes the database.
        if (
          TEST_HOOKS &&
          path === CLOSE_DATABASE &&
          request.method === "POST"
        ) {
          await db.close();
          answerJson(request, response, 200, { database: "closed" });
          return;
        }
        // The test hook that makes a product of a test's own (off on the
        // live site, where the address falls through to the routes' 404).
        if (
          TEST_PRODUCTS &&
          path === TEST_PRODUCTS_PATH &&
          request.method === "POST"
        ) {
          const body = await readSmallJson(request);
          if (!body) {
            answerJson(request, response, 400, {
              code: "VALIDATION_FAILED",
              message: "Send a JSON object.",
              errors: {},
            });
            return;
          }
          const { errors, product } = checkTestProduct(body);
          if (Object.keys(errors).length > 0) {
            answerJson(request, response, 400, {
              code: "VALIDATION_FAILED",
              message: "Check the fields.",
              errors,
            });
            return;
          }
          answerJson(request, response, 201, {
            product: await shop.createTestProduct(db, product),
          });
          return;
        }
        // Ready: the routes answer.
        await handler(request, response, requestUrl);
      });
    },

    // The shop's products for the classic /api/products routes in server.js,
    // read from the database in the shape those routes have always answered.
    async classicProducts() {
      return shop.listClassicProducts(db);
    },

    async classicProduct(id) {
      return shop.findClassicProduct(db, id);
    },

    // Closes the database when the server stops, and sends any spans still
    // waiting (nothing to send when tracing is off).
    async stop() {
      if (db) {
        await db.close().catch(() => {});
      }
      await tracing.stop();
    },
  };
}

module.exports = { createBank };
