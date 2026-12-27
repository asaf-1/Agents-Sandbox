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

// The phone apps' quick guards on the PR gate: the bank's app, mobile/ (Part 7
// of md/plans/mobile-app-plan.md), and the test runner's, mobile-runner/
// (Part 4 of md/plans/runner-app-plan.md). They read files only, in seconds: no
// emulator, no build, no phone run (his word, 2026-12-13: "i dont want mobile
// to drag us fother with time on pre push and post merge so we just add few
// quick tests insted nothing heavy"). The phone tests themselves run on his PC
// (npm run test:mobile and npm run test:mobile:runner).

// An app's folder.
type App = "mobile" | "mobile-runner";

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

// Every .ts and .tsx file of an app's own code: its App.tsx and src/.
function appFiles(app: App): string[] {
  const walk = (dir: string): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const file = path.posix.join(dir, entry.name);
      if (entry.isDirectory()) return walk(file);
      return /\.tsx?$/.test(entry.name) ? [file] : [];
    });
  return [`${app}/App.tsx`, ...walk(`${app}/src`)];
}

// One address a server answers, with its method.
type Route = { method: string; address: string };

// One call an app makes: the method and the address as written (a part built
// while the app runs is "${…}").
type AppCall = Route & { file: string };

// Every request(…) in an app's code (its src/api.ts sends them all): the
// address, a quoted or `template` string, and the method after it (GET when
// none is given).
function appCalls(app: App): AppCall[] {
  const call =
    /\brequest(?:<[^>]*>)?\(\s*(["`])([^"`]*)\1\s*(?:,\s*"(GET|POST|PATCH|PUT|DELETE)")?/g;
  return appFiles(app).flatMap((file) =>
    [...read(file).matchAll(call)].map((m) => ({
      file,
      method: m[3] ?? "GET",
      address: m[2],
    })),
  );
}

// An address's parts without its query: a part built while the app runs
// ("${id}") or a server's parameter ("{id}") becomes "*", which matches any part.
function parts(address: string): string[] {
  return address
    .split("?")[0]
    .replace(/\$\{[^}]*\}/g, "*")
    .replace(/\{[^}]*\}/g, "*")
    .split("/");
}

// Whether one of these routes answers this method at this address.
function answers(routes: Route[], method: string, address: string): boolean {
  const wanted = parts(address);
  return routes.some((route) => {
    const have = parts(route.address);
    return (
      route.method === method &&
      have.length === wanted.length &&
      have.every(
        (part, i) => part === "*" || wanted[i] === "*" || part === wanted[i],
      )
    );
  });
}

// What the bank's API answers (bank/openapi.json).
function bankRoutes(): Route[] {
  const paths: Record<string, object> = JSON.parse(
    read("bank/openapi.json"),
  ).paths;
  return Object.entries(paths).flatMap(([address, methods]) =>
    Object.keys(methods).map((method) => ({
      method: method.toUpperCase(),
      address,
    })),
  );
}

// The part of test-runner/server.js that answers every /api/ call.
function runnerApi(): string {
  const server = read("test-runner/server.js").replace(/\r\n/g, "\n");
  const start = server.indexOf("async function handleApi(");
  return server.slice(start, server.indexOf("\n}\n", start));
}

// What the test runner answers. It has no OpenAPI file, so its routes are read
// from its code, in the four ways it writes them.
function runnerRoutes(): Route[] {
  const code = runnerApi();
  const found = (pattern: RegExp) => [...code.matchAll(pattern)];
  // A run's and an account's own addresses are matched by a pattern each; the
  // text before the id is the same for all of theirs.
  const [run, account] = found(
    /pathname\.match\(\s*\/\^(.+?)\(\[\^\/\]\+\)/g,
  ).map((m) => `${m[1].replaceAll("\\/", "/")}*`);
  return [
    // GET "/api/flows": the whole address.
    ...found(/method === "([A-Z]+)" && pathname === "([^"]+)"/g).map((m) => ({
      method: m[1],
      address: m[2],
    })),
    // GET, starting with "/api/runs/": one run.
    ...found(/method === "([A-Z]+)" && pathname\.startsWith\("([^"]+)"\)/g).map(
      (m) => ({ method: m[1], address: `${m[2]}*` }),
    ),
    // A run's cancel, logs and results.
    ...found(/action === "(\w+)" && method === "([A-Z]+)"/g).map((m) => ({
      method: m[2],
      address: `${run}/${m[1]}`,
    })),
    // An account's password, or the account itself ("!isPassword").
    ...found(/(!?)isPassword && method === "([A-Z]+)"/g).map((m) => ({
      method: m[2],
      address: m[1] ? account : `${account}/password`,
    })),
  ];
}

// The runner page's menu entries that stay on the website. A new entry gets a
// screen in the app, or its id here with the reason. None today.
const WEB_ONLY: string[] = [];

// An app and its server are two versions: the app we ship must be one its own
// server still serves, and every call must say which version it is. `who` is the
// server in words ("the bank"), and `serverFile` holds its oldest version.
function versionsAgree(app: App, who: string, serverFile: string): void {
  const settings = JSON.parse(read(`${app}/app.json`)).expo;
  const server = read(serverFile);
  const oldest = /const DEFAULT_OLDEST = "([^"]+)"/.exec(server)?.[1] ?? "";
  fact("app version", settings.version);
  fact("versionCode", settings.android.versionCode);
  fact(`oldest ${who} serves`, oldest);

  // Both versions are three whole numbers with dots; versionCode is a
  // whole number from 1 (Android refuses anything else).
  const looksRight = /^\d+\.\d+\.\d+$/;
  expect(settings.version, "the app's version looks like 1.2.3").toMatch(
    looksRight,
  );
  expect(oldest, `${who}'s oldest version looks like 1.2.3`).toMatch(
    looksRight,
  );
  expect(
    Number.isInteger(settings.android.versionCode) &&
      settings.android.versionCode >= 1,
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
  expect(notOlder("1.9.0", "1.10.0"), "the compare reads numbers").toBe(false);
  expect(
    notOlder(settings.version, oldest),
    `the app in ${app}/app.json is one ${who} serves: raise the app's version before the oldest in ${serverFile}`,
  ).toBe(true);

  // Every call says which version it is, from the one place it is written.
  const version = read(`${app}/src/version.ts`);
  const api = read(`${app}/src/api.ts`);
  expect(version, "version.ts reads the version from app.json").toContain(
    "appConfig.expo.version",
  );
  expect(version, "the header's name is X-App-Version").toContain(
    'APP_VERSION_HEADER = "X-App-Version"',
  );
  expect(server, `${who} reads the same header`).toContain(
    'HEADER = "x-app-version"',
  );
  expect(api, "request() sends the header on every call").toContain(
    "[APP_VERSION_HEADER]: APP_VERSION,",
  );
}

// Every address written in these files. example.com is in a message only, as an
// example of one.
function addressesIn(files: string[]): string[] {
  return files
    .flatMap((file) =>
      [...read(file).matchAll(/\b(?:https?|wss?):\/\/[\w.-]*\w(?::\d+)?/g)].map(
        (m) => m[0],
      ),
    )
    .filter((address) => !address.endsWith(".example.com"));
}

// An app talks to its server on this PC, and only its live build (Part 6c of
// md/plans/runner-app-plan.md) to the live site: that address is in one file,
// src/address.live.ts, which no other build reads. `service` is the live site's
// name in render.yaml.
function onlyTheLiveBuildIsLive(app: App, pc: string, service: string): void {
  const liveFile = `${app}/src/address.live.ts`;
  const others = [
    ...appFiles(app),
    ...["app.json", "app.config.js", "metro.config.js"].map(
      (name) => `${app}/${name}`,
    ),
  ].filter((file) => file !== liveFile);
  fact("addresses", addressesIn(others));
  fact("the live build's", addressesIn([liveFile]));
  expect(
    addressesIn(others),
    "the app's one address is its server on this PC (src/address.ts)",
  ).toEqual([pc]);
  expect(
    addressesIn([liveFile]),
    "the live build's one address is the live site",
  ).toEqual([`https://${service}.onrender.com`]);
  expect(read("render.yaml"), "which render.yaml has").toContain(
    `name: ${service}\n`,
  );
  // Both files that choose do so on the one setting, and it is off by default.
  for (const name of ["app.config.js", "metro.config.js"]) {
    expect(
      read(`${app}/${name}`),
      `${name} goes live only on APP_TARGET=live`,
    ).toMatch(/process\.env\.APP_TARGET (?:===|!==) "live"/);
  }
}

// Files under these folders, at any depth.
function filesUnder(...dirs: string[]): string[] {
  return dirs.flatMap((dir) =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const file = path.posix.join(dir, entry.name);
      return entry.isDirectory() ? filesUnder(file) : [file];
    }),
  );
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
    const routes = bankRoutes();

    // The check itself: a made-up address and a wrong method are caught, and
    // an address built while the app runs matches the bank's own parts.
    expect(answers(routes, "GET", "/api/bank/no-such-page")).toBe(false);
    expect(answers(routes, "DELETE", "/api/bank/register")).toBe(false);
    expect(answers(routes, "POST", "/api/bank/requests/${id}/${action}")).toBe(
      true,
    );

    // The app's own calls.
    const calls = appCalls("mobile");
    fact("calls", calls.length);
    expect(calls.length, "the app's calls were read").toBeGreaterThan(40);
    const unanswered = calls
      .filter((c) => !answers(routes, c.method, c.address))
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
      "the root .dockerignore lists mobile; mobile/.gitignore lists /android, /.android-local, /.appium/ and *.apk",
    );
    expect(entries(".dockerignore"), "no image needs the phone app").toContain(
      "mobile",
    );
    const gitIgnore = entries("mobile/.gitignore");
    fact("mobile/.gitignore entries", gitIgnore.length);
    for (const entry of ["/android", "/.android-local", "/.appium/", "*.apk"]) {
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
    versionsAgree("mobile", "the bank", "bank/appVersion.js");
  });

  // Its customers are kept in Neon on the live bank, and only a person goes there.
  test("the app calls only the bank on this PC; its live build is the only one with the live address", () => {
    expected(
      "mobile/ has one address, http://127.0.0.1:4173; src/address.live.ts has one, https://agents-playground-app.onrender.com, read only when APP_TARGET is live",
    );
    onlyTheLiveBuildIsLive(
      "mobile",
      "http://127.0.0.1:4173",
      "agents-playground-app",
    );
  });

  // No test, helper or workflow may build, install or open a live app: its users
  // are real, and Start run in the runner's starts a real run on GitHub.
  test("no test and no workflow ever touches a live app", () => {
    expected(
      "only scripts/mobile/test.js --live makes one, through npm run mobile:live, mobile:runner:live and mobile:runner:phone; nothing in .github/workflows, tests/ or framework/ names those, their files or their Android ids",
    );
    const scripts: Record<string, string> = JSON.parse(
      read("package.json"),
    ).scripts;
    const makers = Object.keys(scripts).filter((name) =>
      scripts[name].includes("--live"),
    );
    fact("commands", makers);
    expect(makers, "three commands make a live app").toEqual([
      "mobile:live",
      "mobile:runner:live",
      "mobile:runner:phone",
    ]);
    const live =
      /mobile:(?:runner:)?live|mobile:runner:phone|APP_TARGET|artifacts\/live|phone-key|(?:sandboxbank|testrunner)\.live/;
    const self = "tests/e2e/infra/mobile-app.spec.ts";
    const named = filesUnder(".github/workflows", "tests", "framework")
      .filter((file) => /\.(?:ts|js|py|ya?ml|ini|json)$/.test(file))
      .filter((file) => file !== self && live.test(read(file)));
    expect(named, "nothing automatic goes near them").toEqual([]);
  });
});

test.describe("The test runner app's quick guards", () => {
  // A new entry in the runner page's menu must end with a decision: a screen
  // in the app, or "web only" (WEB_ONLY above).
  test("every entry in the runner's menu is a screen in the app, or web only", () => {
    expected(
      "each id in TABS (test-runner/public/app.js) is a screen in mobile-runner/App.tsx or is in WEB_ONLY; WEB_ONLY holds nothing the menu lost or the app has",
    );
    // The menu's entries: dashboard, run, history and so on.
    const page = read("test-runner/public/app.js");
    const start = page.indexOf("var TABS = [");
    const menu = [
      ...page
        .slice(start, page.indexOf("];", start))
        .matchAll(/\bid: "([^"]+)"/g),
    ].map((m) => m[1]);
    // The app's screens: the tabs, and those that open over them.
    const screens = [
      ...read("mobile-runner/App.tsx").matchAll(
        /<(?:Tab|Stack)\.Screen\s+name="(\w+)"/g,
      ),
    ].map((m) => m[1].toLowerCase());
    fact("menu", menu);
    fact("app's screens", screens);
    expect(menu.length, "the runner's menu was read").toBeGreaterThan(5);
    expect(screens.length, "the app's screens were read").toBeGreaterThan(5);

    const missing = menu.filter(
      (id) => !screens.includes(id) && !WEB_ONLY.includes(id),
    );
    const leftOver = WEB_ONLY.filter(
      (id) => !menu.includes(id) || screens.includes(id),
    );
    fact("missing", missing.length ? missing : "none");
    fact("left over", leftOver.length ? leftOver : "none");
    expect(
      missing,
      "each new entry in the runner's menu gets a screen in mobile-runner/, or goes into WEB_ONLY in this file",
    ).toEqual([]);
    expect(
      leftOver,
      "WEB_ONLY holds only entries the menu has and the app does not",
    ).toEqual([]);
  });

  // If the runner renames or removes an address, the gate fails before the
  // app breaks.
  test("every address the app calls is answered by the runner, with that method", () => {
    expected(
      "each request(…) in mobile-runner/App.tsx and mobile-runner/src/ names a method and address that test-runner/server.js answers; a made-up one is caught",
    );
    const routes = runnerRoutes();
    fact("runner's addresses", routes.length);

    // Every method the runner checks belongs to an address read above, so a
    // route written in a new way fails here, with its reason.
    expect(
      routes.length,
      "handleApi in test-runner/server.js has a route written in a new way: teach runnerRoutes() in this file to read it",
    ).toBe(runnerApi().split('method === "').length - 1);

    // The check itself: a made-up address and a wrong method are caught, and
    // each way of writing a route is read.
    const asked: [string, string, boolean][] = [
      ["GET", "/api/no-such-page", false],
      ["DELETE", "/api/flows", false],
      ["GET", "/api/runs/${id}/cancel", false],
      ["GET", "/api/runs?limit=50", true],
      ["GET", "/api/runs/${id}", true],
      ["POST", "/api/runs/${id}/cancel", true],
      ["PATCH", "/api/users/${name}", true],
      ["POST", "/api/users/${name}/password", true],
    ];
    for (const [method, address, answered] of asked) {
      expect(
        answers(routes, method, address),
        `${method} ${address} is ${answered ? "" : "not "}answered`,
      ).toBe(answered);
    }

    // The app's own calls. Only request() may send one, or it is not seen here.
    const senders = appFiles("mobile-runner").filter((file) =>
      /\bfetch\(/.test(read(file)),
    );
    expect(senders, "only request() in src/api.ts sends a call").toEqual([
      "mobile-runner/src/api.ts",
    ]);
    const calls = appCalls("mobile-runner");
    fact("calls", calls.length);
    expect(calls.length, "the app's calls were read").toBeGreaterThan(15);
    const unanswered = calls
      .filter((c) => !answers(routes, c.method, c.address))
      .map((c) => `${c.file}: ${c.method} ${c.address}`);
    fact("unanswered", unanswered.length ? unanswered : "none");
    expect(
      unanswered,
      "every call the app makes is answered in test-runner/server.js",
    ).toEqual([]);
  });

  // The app's packages and its generated and built files never reach an image
  // or git, and the app talks to the runner on this PC only.
  test("the app stays out of the Docker images and git, and calls only the runner on this PC", () => {
    expected(
      "the root .dockerignore lists mobile-runner; mobile-runner/.gitignore lists /android, /.android-local, /.phone-key (the phone app's signing key) and *.apk; Appium's driver goes to mobile/.appium/, which git ignores; the app's only address is http://127.0.0.1:4300, and src/address.live.ts's is https://agents-playground-test-runner.onrender.com, read only when APP_TARGET is live; app.json takes out the permission to draw over other apps",
    );
    expect(entries(".dockerignore"), "no image needs the app").toContain(
      "mobile-runner",
    );
    const gitIgnore = entries("mobile-runner/.gitignore");
    for (const entry of [
      "/android",
      "/.android-local",
      "/.phone-key",
      "*.apk",
    ]) {
      expect(gitIgnore, `${entry} stays out of git`).toContain(entry);
    }
    // The test tools are in mobile/ and serve both apps.
    expect(
      read("scripts/mobile/test.js"),
      "Appium's driver is kept in mobile/.appium/, for both apps",
    ).toContain('APPIUM_HOME = path.join(MOBILE, ".appium")');
    expect(
      entries("mobile/.gitignore"),
      "/.appium/ stays out of git",
    ).toContain("/.appium/");

    // Its one address is the runner's own port, from the runner's settings.
    const port = /const DEFAULT_PORT = (\d+);/.exec(
      read("test-runner/src/config.js"),
    )?.[1];
    expect(port, "the runner's port was read").toBe("4300");
    onlyTheLiveBuildIsLive(
      "mobile-runner",
      `http://127.0.0.1:${port}`,
      "agents-playground-test-runner",
    );
    // React Native adds "Display over other apps" by itself; nothing here
    // draws over another app, so the build takes it out (2026-12-27).
    const settings = JSON.parse(read("mobile-runner/app.json")).expo.android;
    expect(
      settings.blockedPermissions,
      "the app never asks to draw over other apps",
    ).toContain("android.permission.SYSTEM_ALERT_WINDOW");
  });

  // The app and the runner are two versions (Part 5 of the runner app's plan).
  test("the app's version is one the runner serves, and every call carries it", () => {
    expected(
      "mobile-runner/app.json has a version like 1.2.3 and a versionCode from 1; it is not older than the oldest the runner serves (test-runner/src/app-version.js); api.ts sends X-App-Version from version.ts, which reads app.json",
    );
    versionsAgree(
      "mobile-runner",
      "the runner",
      "test-runner/src/app-version.js",
    );
  });
});

test.describe("Both phone apps' typing screens", () => {
  // The keyboard covered the boxes under the one in use and the form's button,
  // in both apps (Asaf, 2026-12-20: "the kebord hide the buttons"). Each app's
  // src/components/keyboard.tsx fixes it for every list that scrolls in a
  // KeyboardScroll; the phone tests (keyboard.spec.ts in tests/mobile and
  // tests/mobile-runner) check it on every typing screen. This keeps the fix in
  // place between those runs: a text box in a plain ScrollView, a button or a
  // box that no longer reports to it, or the two copies drifting apart.
  test("every list with a text box keeps the box and its button above the keyboard", () => {
    expected(
      "in mobile/ and mobile-runner/, no text box is inside a plain ScrollView; Button and Field report to KeyboardScroll; the two keyboard.tsx are the same under their first lines",
    );
    const typing = /<(?:Field|TextInput|SearchBox)\b/;
    for (const app of ["mobile", "mobile-runner"] as const) {
      // A text box between <ScrollView and </ScrollView>; one above a list
      // that scrolls (the console output's search) stays put and is fine.
      const plain = appFiles(app).filter(
        (file) =>
          !file.endsWith("/keyboard.tsx") &&
          (read(file).match(/<ScrollView\b[\s\S]*?<\/ScrollView>/g) ?? []).some(
            (list) => typing.test(list),
          ),
      );
      fact(`${app}: text boxes in a plain ScrollView`, plain);
      expect(
        plain,
        `${app}: every list with a text box is a KeyboardScroll`,
      ).toEqual([]);
      const ui = read(`${app}/src/components/ui.tsx`);
      expect(ui, `${app}: its buttons say where they are`).toMatch(
        /useFormButton\(self, kind === "(?:primary|main)"\)/,
      );
      expect(ui, `${app}: its boxes say when they are in use`).toMatch(
        /box\.typing\(\)/,
      );
    }
    const code = (app: App) => {
      const text = read(`${app}/src/components/keyboard.tsx`);
      return text.slice(text.indexOf("\nimport"));
    };
    expect(code("mobile"), "the two apps' keyboard.tsx are the same").toBe(
      code("mobile-runner"),
    );
  });
});
