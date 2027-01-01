// The phone app and the bank are two versions (Part 10 of
// md/plans/mobile-app-plan.md). A phone keeps an old app until it is updated,
// while the bank moves on, so the bank states the oldest app version it still
// serves, and refuses anything older with 426 APP_TOO_OLD. The app then shows
// "Update required" (mobile/App.tsx) instead of failing oddly.
//
// Only the phone app sends X-App-Version (mobile/src/api.ts). The website,
// every test and curl send no header, and nothing changes for them.

// The header the app sends, as Node names it (lower case).
const HEADER = "x-app-version";

// A version: three whole numbers with dots, like 1.2.3.
const VERSION = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;

// The oldest app version the bank serves. Raise it when a bank change needs a
// newer app; the gate's check (tests/e2e/infra/mobile-app.spec.ts) fails if
// the app in mobile/app.json would then be refused by its own bank.
const DEFAULT_OLDEST = "1.0.0";

// The addresses an app of any version may still ask: the bank's status (where
// it reads the oldest version) and its ready check. The live check is
// answered before this one (bank/index.js).
const ALWAYS_ANSWERED = new Set(["/api/bank/status", "/api/bank/health/ready"]);

// The three numbers of a version, or null when it is not like 1.2.3.
function parse(text) {
  const match = VERSION.exec(String(text));
  return match ? match.slice(1, 4).map(Number) : null;
}

// Whether version a is older than version b (both already parsed).
function older(a, b) {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}

// The oldest version from BANK_OLDEST_APP_VERSION, which only the phone test's
// own bank sets (tests/mobile/functional/negative/app-version.spec.ts), else the default. A value
// not like 1.2.3 stops the bank at start with a sentence, never a guess.
function readOldest() {
  const fromEnv = String(process.env.BANK_OLDEST_APP_VERSION || "").trim();
  const value = fromEnv || DEFAULT_OLDEST;
  if (!parse(value)) {
    throw new Error(
      `BANK_OLDEST_APP_VERSION must look like 1.2.3 (three whole numbers with dots); it is "${value}".`,
    );
  }
  return value;
}
const OLDEST = readOldest();
const OLDEST_PARTS = parse(OLDEST);

// Checks one request's app version. Returns null when the bank answers as
// usual (no header, an always-answered address, or a version that is new
// enough), or the refusal to send: its status and body.
function checkAppVersion(request, path) {
  const sent = request.headers[HEADER];
  if (sent === undefined || ALWAYS_ANSWERED.has(path)) return null;

  // A header that is not a version: say which header, and what it must be.
  const version = String(sent).trim();
  const parts = parse(version);
  if (!parts) {
    return {
      status: 400,
      body: {
        code: "VALIDATION_FAILED",
        message: "Check the app version.",
        errors: {
          "X-App-Version": "three whole numbers with dots, like 1.2.3",
        },
      },
    };
  }

  // Older than the bank serves: 426, HTTP's "upgrade needed", with both
  // versions so the app can show them.
  if (older(parts, OLDEST_PARTS)) {
    return {
      status: 426,
      body: {
        code: "APP_TOO_OLD",
        message:
          "This version of the app is no longer supported. Update to the latest version to keep using the app.",
        appVersion: version,
        oldestAppVersion: OLDEST,
      },
    };
  }
  return null;
}

// What bank/index.js uses.
module.exports = {
  DEFAULT_OLDEST,
  OLDEST_APP_VERSION: OLDEST,
  checkAppVersion,
};
