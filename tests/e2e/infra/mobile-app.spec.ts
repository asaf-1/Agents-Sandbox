// Reads files and folders, and their paths.
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";

// The phone app's quick guards on the PR gate (Part 7 of
// md/plans/mobile-app-plan.md). They read files only, in seconds: no
// emulator, no build, no phone run (his word, 2026-12-13: "i dont want mobile
// to drag us fother with time on pre push and post merge so we just add few
// quick tests insted nothing heavy"). The phone tests themselves run on his PC
// (npm run test:mobile).

// A file's text.
function read(file: string): string {
  return readFileSync(file, "utf8");
}

// A file's lines, without comments or blanks.
function entries(file: string): string[] {
  return read(file)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("#"));
}

// Every .ts and .tsx file of the app's own code: mobile/App.tsx and src/.
function appFiles(): string[] {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const file = path.posix.join(dir, entry.name);
      if (entry.isDirectory()) return walk(file);
      return /\.tsx?$/.test(entry.name) ? [file] : [];
    });
  return ["mobile/App.tsx", ...walk("mobile/src")];
}

// One call the app makes to the bank: the method and the address as written
// (a part built while the app runs is "${…}").
type AppCall = { file: string; method: string; address: string };

// Every request(…) in the app's code (mobile/src/api.ts sends them all): the
// address, a quoted or `template` string, and the method after it (GET when
// none is given).
function appCalls(): AppCall[] {
  const call =
    /\brequest(?:<[^>]*>)?\(\s*(["`])([^"`]*)\1\s*(?:,\s*"(GET|POST|PATCH|PUT|DELETE)")?/g;
  return appFiles().flatMap((file) =>
    [...read(file).matchAll(call)].map((m) => ({
      file,
      method: m[3] ?? "GET",
      address: m[2],
    })),
  );
}

// An address's parts without its query: a part built while the app runs
// ("${id}") or a bank parameter ("{id}") becomes "*", which matches any part.
function parts(address: string): string[] {
  return address
    .split("?")[0]
    .replace(/\$\{[^}]*\}/g, "*")
    .replace(/\{[^}]*\}/g, "*")
    .split("/");
}

// Whether the bank's API (bank/openapi.json's paths) answers this method at
// this address.
function bankAnswers(
  paths: Record<string, Record<string, unknown>>,
  method: string,
  address: string,
): boolean {
  const wanted = parts(address);
  return Object.entries(paths).some(([bankPath, methods]) => {
    const have = parts(bankPath);
    return (
      have.length === wanted.length &&
      have.every(
        (part, i) => part === "*" || wanted[i] === "*" || part === wanted[i],
      ) &&
      method.toLowerCase() in methods
    );
  });
}

test.describe("The phone app's quick guards", () => {
  // A new website page must end with a decision: a phone screen, or "web
  // only" (mobile/src/webPages.ts). Both lists must hold the same addresses.
  test("every website page is in the app's page list, as a screen or web only", () => {
    expected(
      "the routes in web/src/App.tsx and the addresses in mobile/src/webPages.ts are the same, none missing and none left over",
    );
    const routes = [...read("web/src/App.tsx").matchAll(/path="([^"]+)"/g)].map(
      (m) => m[1],
    );
    const list = read("mobile/src/webPages.ts");
    const listed = [...list.matchAll(/^\s*"([^"]+)":\s*"[^"]+",?$/gm)].map(
      (m) => m[1],
    );
    fact("website pages", routes.length);
    fact("in the app's list", listed.length);
    expect(routes.length, "the website's routes were read").toBeGreaterThan(30);

    const missing = routes.filter((route) => !listed.includes(route));
    const leftOver = listed.filter((page) => !routes.includes(page));
    fact("missing", missing.length ? missing : "none");
    fact("left over", leftOver.length ? leftOver : "none");
    expect(
      missing,
      "each new website page is added to mobile/src/webPages.ts: its phone screen, or web only",
    ).toEqual([]);
    expect(
      leftOver,
      "a page taken off the website leaves the app's list too",
    ).toEqual([]);
  });

  // If the bank renames or removes an address, the gate fails before the
  // app breaks.
  test("every address the app calls is answered by the bank, with that method", () => {
    expected(
      "each request(…) in mobile/App.tsx and mobile/src/ names a method and address that bank/openapi.json has; a made-up one is caught",
    );
    const paths = JSON.parse(read("bank/openapi.json")).paths;

    // The check itself: a made-up address and a wrong method are caught, and
    // an address built while the app runs matches the bank's own parts.
    expect(bankAnswers(paths, "GET", "/api/bank/no-such-page")).toBe(false);
    expect(bankAnswers(paths, "DELETE", "/api/bank/register")).toBe(false);
    expect(
      bankAnswers(paths, "POST", "/api/bank/requests/${id}/${action}"),
    ).toBe(true);

    // The app's own calls.
    const calls = appCalls();
    fact("calls", calls.length);
    expect(calls.length, "the app's calls were read").toBeGreaterThan(40);
    const unanswered = calls
      .filter((c) => !bankAnswers(paths, c.method, c.address))
      .map((c) => `${c.file}: ${c.method} ${c.address}`);
    fact("unanswered", unanswered.length ? unanswered : "none");
    expect(
      unanswered,
      "every call the app makes is in bank/openapi.json",
    ).toEqual([]);
  });

  // The app's packages (about 1 GB) and its generated and built files never
  // reach an image or git.
  test("the app stays out of the Docker images, and its built files out of git", () => {
    expected(
      "the root .dockerignore lists mobile; mobile/.gitignore lists /android, /.appium/ and *.apk",
    );
    expect(entries(".dockerignore"), "no image needs the phone app").toContain(
      "mobile",
    );
    const gitIgnore = entries("mobile/.gitignore");
    fact("mobile/.gitignore entries", gitIgnore.length);
    for (const entry of ["/android", "/.appium/", "*.apk"]) {
      expect(gitIgnore, `${entry} stays out of git`).toContain(entry);
    }
  });

  // The app and the bank are two versions (Part 10 of the mobile plan): the
  // app we ship must be one its own bank still serves, and every call must
  // say which version it is.
  test("the app's version is one the bank serves, and every call carries it", () => {
    expected(
      "mobile/app.json has a version like 1.2.3 and a versionCode from 1; it is not older than the oldest the bank serves (bank/appVersion.js); api.ts sends X-App-Version from version.ts, which reads app.json",
    );
    const app = JSON.parse(read("mobile/app.json")).expo;
    const bank = read("bank/appVersion.js");
    const oldest = /const DEFAULT_OLDEST = "([^"]+)"/.exec(bank)?.[1] ?? "";
    fact("app version", app.version);
    fact("versionCode", app.android.versionCode);
    fact("bank's oldest", oldest);

    // Both versions are three whole numbers with dots; versionCode is a
    // whole number from 1 (Android refuses anything else).
    const looksRight = /^\d+\.\d+\.\d+$/;
    expect(app.version, "the app's version looks like 1.2.3").toMatch(
      looksRight,
    );
    expect(oldest, "the bank's oldest version looks like 1.2.3").toMatch(
      looksRight,
    );
    expect(
      Number.isInteger(app.android.versionCode) && app.android.versionCode >= 1,
      "Android's versionCode is a whole number from 1",
    ).toBe(true);

    // Not older: compared number by number, so 1.10.0 is newer than 1.9.0.
    const numbers = (v: string) => v.split(".").map(Number);
    const notOlder = (a: string, b: string) => {
      const [x, y] = [numbers(a), numbers(b)];
      const i = x.findIndex((n, k) => n !== y[k]);
      return i === -1 || x[i] > y[i];
    };
    expect(notOlder("1.10.0", "1.9.0"), "the compare reads numbers").toBe(true);
    expect(notOlder("1.9.0", "1.10.0"), "the compare reads numbers").toBe(
      false,
    );
    expect(
      notOlder(app.version, oldest),
      "the app in mobile/app.json is one its own bank serves: raise the app's version before the bank's oldest",
    ).toBe(true);

    // Every call says which version it is, from the one place it is written.
    const version = read("mobile/src/version.ts");
    const api = read("mobile/src/api.ts");
    expect(version, "version.ts reads the version from app.json").toContain(
      "appConfig.expo.version",
    );
    expect(version, "the header's name is X-App-Version").toContain(
      'APP_VERSION_HEADER = "X-App-Version"',
    );
    expect(bank, "the bank reads the same header").toContain(
      'HEADER = "x-app-version"',
    );
    expect(api, "request() sends the header on every call").toContain(
      "[APP_VERSION_HEADER]: APP_VERSION,",
    );
  });
});
