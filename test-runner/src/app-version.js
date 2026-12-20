// The phone app and the runner are two versions. A phone keeps an old app until
// it is updated, while the runner moves on, so the runner has an oldest app
// version it still serves and refuses anything older with 426 APP_TOO_OLD. The
// app then shows "Update required" (mobile-runner/App.tsx) instead of failing
// oddly. The bank does the same for its own app (bank/appVersion.js in the
// repository; this app ships alone, so it shares no code with it).
//
// Only the phone app sends X-App-Version (mobile-runner/src/api.ts). The
// website, the tests and curl send no header, and nothing changes for them.
//
// config.js reads the setting and requires this file, never the reverse.

// The header the app sends, as Node names it (lower case).
const HEADER = "x-app-version";

// A version: three whole numbers with dots, like 1.2.3.
const VERSION = /^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;

// The oldest app version the runner serves. Raise it when a change here needs a
// newer app, after the new app is out; the gate's check
// (tests/e2e/infra/mobile-app.spec.ts) fails if the app in
// mobile-runner/app.json would then be refused by its own runner.
const DEFAULT_OLDEST = "1.0.0";

// The address an app of any version may still ask: the health check, which also
// names the oldest version served. The page's own files are not under /api/, so
// they never reach this check.
const ALWAYS_ANSWERED = new Set(["/api/health"]);

// The three numbers of a version, or null when it is not like 1.2.3.
function parse(text) {
  const match = VERSION.exec(String(text));
  return match ? match.slice(1, 4).map(Number) : null;
}

// Whether a text is a version.
function isVersion(text) {
  return parse(text) !== null;
}

// Whether version a is older than version b (both already parsed).
function older(a, b) {
  for (let i = 0; i < 3; i += 1) {
    if (a[i] !== b[i]) return a[i] < b[i];
  }
  return false;
}

// Checks one call's app version against the oldest served. Returns null when
// the runner answers as usual (no header, the health check, or a version that
// is new enough), or the refusal to send: its status and body.
function checkAppVersion(request, pathname, oldest) {
  const sent = request.headers[HEADER];
  if (sent === undefined || ALWAYS_ANSWERED.has(pathname)) return null;

  // A header that is not a version: say which header, and what it must be.
  const version = String(sent).trim();
  const parts = parse(version);
  if (!parts) {
    return {
      status: 400,
      body: {
        message:
          "X-App-Version must be three whole numbers with dots, like 1.2.3.",
      },
    };
  }

  // Older than the runner serves: 426, HTTP's "upgrade needed", with both
  // versions so the app can show them.
  if (older(parts, parse(oldest))) {
    return {
      status: 426,
      body: {
        code: "APP_TOO_OLD",
        message:
          "This version of the app is no longer supported. Update to the latest version to keep using the app.",
        appVersion: version,
        oldestAppVersion: oldest,
      },
    };
  }
  return null;
}

// What config.js and server.js use.
module.exports = { DEFAULT_OLDEST, isVersion, checkAppVersion };
