// Reads the site's addresses, the page objects and the tests.
import { existsSync, readFileSync, readdirSync } from "node:fs";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";

// The guard on the screens' tests (Asaf, 2027-01-01): every screen of the bank
// website has one page object, a smoke test (it renders, every part in its
// place) and a sanity test (its buttons, drop-downs and links work). A new
// screen without them would have no quick check at all, and nothing would say
// so. Offline: it reads files.

// The folders whose tests use page objects only. The AI agents' tests
// (scenarios) and the healer's demo (generated) look for parts that are not
// there on purpose, so they are not read.
const BY_PAGE_OBJECT = [
  "tests/backend",
  "tests/e2e/smoke",
  "tests/e2e/sanity",
  "tests/e2e/functional",
  "tests/e2e/non-functional",
];

// The one lookup left in a test, with its why.
const LOOKUPS_ON_PURPOSE: Record<string, string> = {
  "tests/e2e/functional/negative/functional-negative.spec.ts":
    "looks for Refresh by its old words, which a planted fault renames: the lookup the healer repairs",
};

// The one screen whose page object has a shorter name than its file.
const OTHER_NAME: Record<string, string> = { ProductDetailPage: "ProductPage" };

// Every screen the app has an address for, by the name of its page object.
function screens(): string[] {
  const app = readFileSync("web/src/App.tsx", "utf8");
  const names = [...app.matchAll(/element=\{<(\w+Page) \/>\}/g)].map(
    (match) => OTHER_NAME[match[1]] ?? match[1],
  );
  return [...new Set(names)].sort();
}

// Every page object file, by section.
function pageObjects(): string[] {
  return readdirSync("framework/pom", { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .flatMap((entry) =>
      readdirSync(`framework/pom/${entry.name}`).map(
        (file) => `framework/pom/${entry.name}/${file}`,
      ),
    );
}

// The screens one kind of test opens: a react-*-<kind>.spec.ts file's own
// screen is the one its first line of notes names through the page object.
function covered(kind: "smoke" | "sanity"): Map<string, string[]> {
  const found = new Map<string, string[]>();
  for (const file of readdirSync(`tests/e2e/${kind}`)) {
    if (!file.endsWith(`-${kind}.spec.ts`)) continue;
    const source = readFileSync(`tests/e2e/${kind}/${file}`, "utf8");
    for (const match of source.matchAll(/= new (\w+Page)\(page\)/g)) {
      found.set(match[1], [...(found.get(match[1]) ?? []), file]);
    }
  }
  return found;
}

test.describe("Every screen's tests (guard)", () => {
  // One page object each, never two.
  test("every screen has exactly one page object", () => {
    expected(
      "each screen with an address in web/src/App.tsx has one file in framework/pom/<section>/",
    );
    const files = pageObjects();
    const names = screens();
    fact("screens", names.length);
    expect(names.length, "the addresses were read").toBeGreaterThan(40);
    for (const name of names) {
      expect(
        files.filter((file) => file.endsWith(`/${name}.ts`)),
        `${name} has one page object`,
      ).toHaveLength(1);
    }
  });

  // A smoke test and a sanity test each.
  test("every screen has a smoke test and a sanity test", () => {
    expected(
      "each screen's page object is used by a file in tests/e2e/smoke and by one in tests/e2e/sanity",
    );
    for (const kind of ["smoke", "sanity"] as const) {
      expect(existsSync(`tests/e2e/${kind}`), `the ${kind} folder`).toBe(true);
      const tested = covered(kind);
      const missing = screens().filter((name) => !tested.has(name));
      fact(`screens without a ${kind} test`, missing.length);
      expect(missing, `every screen has a ${kind} test`).toEqual([]);
    }
  });

  // A lookup written in a test is fixed once per test when a screen changes;
  // in the page object it is fixed once.
  test("no test finds an element by itself", () => {
    expected(
      "no getByTestId, getByRole, getByText, getByLabel, getByPlaceholder or locator(...) in the website's tests, but for the one left on purpose",
    );
    const lookup =
      /\.(getBy(TestId|Role|Text|Label|Placeholder|Title|AltText)|locator)\(/;
    const files = BY_PAGE_OBJECT.flatMap((folder) =>
      readdirSync(folder, { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".ts"))
        .map((file) => `${folder}/${file.replaceAll("\\", "/")}`),
    );
    fact("files read", files.length);
    expect(files.length, "the files were found").toBeGreaterThan(200);
    const found = files.filter((file) =>
      lookup.test(readFileSync(file, "utf8")),
    );
    fact("left on purpose", LOOKUPS_ON_PURPOSE);
    expect(found, "the part belongs in the screen's page object").toEqual(
      Object.keys(LOOKUPS_ON_PURPOSE),
    );
  });
});

// The same rule for the bank's phone app (Asaf, 2027-01-01: "they getting the
// same treatment as the website right?"): one object per screen in
// framework/mobile/pom, a smoke and a sanity test for each, and no test that
// finds a part of a screen by itself. Its tests need an emulator and never run on
// a pull request; these checks only read files.

// The screens that share an object with the form they belong to: a check before
// sending, and a receipt.
const SAME_OBJECT: Record<string, string> = {
  ReviewPage: "TransferPage",
  ReceiptPage: "TransferPage",
  BillReviewPage: "BillPayPage",
  BillReceiptPage: "BillPayPage",
};

// Every .ts or .tsx file under a folder.
function sources(folder: string): string[] {
  return readdirSync(folder, { recursive: true, encoding: "utf8" })
    .filter((file) => /\.tsx?$/.test(file))
    .map((file) => `${folder}/${file.replaceAll("\\", "/")}`);
}

// Every screen of the phone app, by the name of its object.
function phoneScreens(): string[] {
  const app = readFileSync("mobile/App.tsx", "utf8");
  // The app calls them LoginScreen; the page object is LoginPage, as on the
  // website.
  const names = [...app.matchAll(/(?:component=\{|<)(\w+)Screen\b/g)].map(
    (match) => SAME_OBJECT[`${match[1]}Page`] ?? `${match[1]}Page`,
  );
  return [...new Set(names)].sort();
}

test.describe("Every phone screen's tests (guard)", () => {
  // One object each, and the quick tests that open it and press it.
  test("every phone screen has one object, a smoke test and a sanity test", () => {
    expected(
      "each screen in mobile/App.tsx has one file in framework/mobile/pom/<section>/, and is used in tests/mobile/smoke and in tests/mobile/sanity",
    );
    const objects = sources("framework/mobile/pom");
    const names = phoneScreens();
    fact("screens", names.length);
    expect(names.length, "the app's screens were read").toBeGreaterThan(30);
    for (const name of names) {
      expect(
        objects.filter((file) => file.endsWith(`/${name}.ts`)),
        `${name} has one object`,
      ).toHaveLength(1);
    }
    for (const kind of ["smoke", "sanity"]) {
      const text = sources(`tests/mobile/${kind}`)
        .map((file) => readFileSync(file, "utf8"))
        .join("\n");
      const missing = names.filter((name) => !text.includes(`new ${name}(`));
      expect(missing, `every screen has a ${kind} test`).toEqual([]);
    }
  });

  // A lookup in a test, or an id the app no longer gives, is found here in
  // milliseconds and not in a run of the emulator.
  test("no phone test finds a part by itself, and every part's id is one the app gives", () => {
    expected(
      "no $(...), $$(...), id= or scrollTo with a written id in tests/mobile; every id in framework/mobile/pom is a testID in mobile/",
    );
    const lookup = /(?<![\w`])\$\$?\(|["'`]id=|\bscrollTo\(\s*["'`]/;
    const tests = sources("tests/mobile");
    fact("test files", tests.length);
    expect(
      tests.filter((file) => lookup.test(readFileSync(file, "utf8"))),
      "the part belongs in the screen's object",
    ).toEqual([]);

    // The app's own code, where each testID is given.
    const app = ["mobile/App.tsx", ...sources("mobile/src")]
      .map((file) => readFileSync(file, "utf8"))
      .join("\n");
    const parts = sources("framework/mobile/pom").flatMap((file) =>
      [
        ...readFileSync(file, "utf8").matchAll(/\$\(["`]id=([^"`]+)["`]\)/g),
      ].map((match) => ({ file, id: match[1] })),
    );
    fact("parts", parts.length);
    expect(parts.length, "the parts were read").toBeGreaterThan(200);
    // A whole id is written in the app as it is. One with a changing end
    // (card-freeze-<id>) is there as its start: in a template, given to a row of
    // choices that adds the end, or written out line by line (More's lines).
    const unknown = parts.filter(({ id }) => {
      const start = id.split("${")[0];
      if (start === id) return !app.includes(`"${id}"`);
      const name = start.replace(/-$/, "");
      const given = [`\`${start}\${`, `"${name}"`, `"${start}`];
      return !given.some((text) => app.includes(text));
    });
    expect(
      unknown.map(({ file, id }) => `${file}: ${id}`),
      "the app gives this testID",
    ).toEqual([]);
  });
});

// The same rule for the test runner's website (Asaf, 2027-01-01): one page object
// per screen in framework/runner/pom, a smoke and a sanity test for each, and no
// test that finds a part by itself. Its tests run on the PC only
// (npm run test:runner); these checks only read files.

// The one row whose id the page puts together (options.prefix + "-row").
const PUT_TOGETHER = ["quick-row"];

// Every screen of the runner's website, by the name of its page object: each
// panel of the page, and the sign-in card.
function runnerScreens(): string[] {
  const page = readFileSync("test-runner/public/index.html", "utf8");
  const names = [...page.matchAll(/id="panel-([a-z-]+)"/g)].map((match) =>
    match[1]
      .split("-")
      .map((word) => word[0].toUpperCase() + word.slice(1))
      .join(""),
  );
  return ["SignInPage", ...names.map((name) => `${name}Page`)].sort();
}

test.describe("Every screen of the test runner's website (guard)", () => {
  // One page object each, and the quick tests that open it and press it.
  test("every runner screen has one page object, a smoke test and a sanity test", () => {
    expected(
      "the sign-in card and each panel in test-runner/public/index.html have one file in framework/runner/pom, used in tests/runner/smoke and in tests/runner/sanity",
    );
    const objects = sources("framework/runner/pom");
    const names = runnerScreens();
    fact("screens", names);
    expect(names.length, "the page's screens were read").toBeGreaterThan(7);
    for (const name of names) {
      expect(
        objects.filter((file) => file.endsWith(`/${name}.ts`)),
        `${name} has one page object`,
      ).toHaveLength(1);
    }
    for (const kind of ["smoke", "sanity"]) {
      const text = sources(`tests/runner/${kind}`)
        .map((file) => readFileSync(file, "utf8"))
        .join("\n");
      const missing = names.filter((name) => !text.includes(`new ${name}(`));
      expect(missing, `every screen has a ${kind} test`).toEqual([]);
    }
  });

  // A lookup in a test, or an id the page no longer gives, is found here on
  // every pull request, though the runner's own tests run on the PC only.
  test("no runner test finds a part by itself, and every part's id is one the page gives", () => {
    expected(
      "no getByTestId, getByRole, getByText, getByLabel, getByPlaceholder or locator(...) in tests/runner; every data-testid in framework/runner/pom is in test-runner/public",
    );
    const lookup =
      /\b\w+\s*\.(getBy(TestId|Role|Text|Label|Placeholder|Title|AltText)|locator)\(/;
    // The triage rules are tested with error messages that quote such calls.
    const tests = sources("tests/runner").filter(
      (file) => !file.startsWith("tests/runner/unit/"),
    );
    fact("test files", tests.length);
    expect(tests.length, "the files were found").toBeGreaterThan(30);
    expect(
      tests.filter((file) => lookup.test(readFileSync(file, "utf8"))),
      "the part belongs in the screen's page object",
    ).toEqual([]);

    // The page's own code, where each id is given.
    const page = ["index.html", "app.js"]
      .map((file) => readFileSync(`test-runner/public/${file}`, "utf8"))
      .join("\n");
    const parts = sources("framework/runner/pom").flatMap((file) =>
      [
        ...readFileSync(file, "utf8").matchAll(
          /getByTestId\(["`]([^"`]+)["`]\)|\[data-testid="([^"]+)"\]/g,
        ),
      ].map((match) => ({ file, id: match[1] ?? match[2] })),
    );
    fact("parts", parts.length);
    expect(parts.length, "the parts were read").toBeGreaterThan(150);
    // A whole id is written in the page as it is; one with a changing end
    // (tab-<name>) is there as its start.
    const unknown = parts.filter(({ id }) => {
      if (PUT_TOGETHER.includes(id)) return false;
      const start = id.split("${")[0];
      return !page.includes(start === id ? `"${id}"` : `"${start}`);
    });
    expect(
      unknown.map(({ file, id }) => `${file}: ${id}`),
      "the page gives this data-testid",
    ).toEqual([]);
  });
});

// The same rule for the test runner's phone app (Asaf, 2027-01-01: "now move to
// the mobiler runner"): one page object per screen in framework/mobile/runner/pom,
// a smoke and a sanity test for each, and no test that finds a part by itself. Its
// tests need an emulator and run on the PC only; these checks only read files.

// The app's sign-in screen, which has the website's name for it here.
const SAME_NAME: Record<string, string> = { AuthPage: "SignInPage" };

test.describe("Every screen of the test runner's phone app (guard)", () => {
  // One page object each, and the quick tests that open it and press it.
  test("every screen of the runner's phone app has one page object, a smoke test and a sanity test", () => {
    expected(
      "each screen in mobile-runner/App.tsx has one file in framework/mobile/runner/pom, and is used in tests/mobile-runner/smoke and in tests/mobile-runner/sanity",
    );
    const app = readFileSync("mobile-runner/App.tsx", "utf8");
    // The frame around the six tabs is not a screen of its own.
    const names = [
      ...new Set(
        [...app.matchAll(/(?:component=\{|<)(\w+)Screen\b/g)]
          .map((match) => `${match[1]}Page`)
          .filter((name) => name !== "TabsPage")
          .map((name) => SAME_NAME[name] ?? name),
      ),
    ].sort();
    fact("screens", names);
    expect(names.length, "the app's screens were read").toBeGreaterThan(11);
    const objects = sources("framework/mobile/runner/pom");
    for (const name of names) {
      expect(
        objects.filter((file) => file.endsWith(`/${name}.ts`)),
        `${name} has one page object`,
      ).toHaveLength(1);
    }
    for (const kind of ["smoke", "sanity"]) {
      const text = sources(`tests/mobile-runner/${kind}`)
        .map((file) => readFileSync(file, "utf8"))
        .join("\n");
      const missing = names.filter((name) => !text.includes(`new ${name}(`));
      expect(missing, `every screen has a ${kind} test`).toEqual([]);
    }
  });

  // A lookup in a test, or an id the app no longer gives, is found here in
  // milliseconds and not in a run of the emulator.
  test("no test of the runner's phone app finds a part by itself, and every part's id is one the app gives", () => {
    expected(
      "no $(...), $$(...), id= or scrollTo with a written id in tests/mobile-runner; every id in framework/mobile/runner/pom is a testID in mobile-runner/",
    );
    const lookup =
      /(?<![\w`])\$\$?\(|["'`]id=|\b(scrollTo|press|settled)\(\s*["'`]/;
    const tests = sources("tests/mobile-runner");
    fact("test files", tests.length);
    expect(tests.length, "the files were found").toBeGreaterThan(25);
    expect(
      tests.filter((file) => lookup.test(readFileSync(file, "utf8"))),
      "the part belongs in the screen's page object",
    ).toEqual([]);

    // The app's own code, where each testID is given.
    const app = ["mobile-runner/App.tsx", ...sources("mobile-runner/src")]
      .map((file) => readFileSync(file, "utf8"))
      .join("\n");
    const parts = sources("framework/mobile/runner/pom").flatMap((file) =>
      [
        ...readFileSync(file, "utf8").matchAll(
          /\$\(["`]id=([^"`]+)["`]\)|new Dropdown\("([^"]+)"\)/g,
        ),
      ].map((match) => ({ file, id: match[1] ?? match[2] })),
    );
    fact("parts", parts.length);
    expect(parts.length, "the parts were read").toBeGreaterThan(100);
    // An id is written in the app whole, as the start of a template, or as the id
    // of a part that adds an end of its own to it ("-value", "-show", "-clear", a
    // choice's own).
    const given = (id: string): boolean => {
      const start = id.split("${")[0];
      if (start !== id) {
        return (
          app.includes(`\`${start}`) ||
          app.includes(`"${start}`) ||
          app.includes(`"${start.replace(/-$/, "")}"`)
        );
      }
      if (app.includes(`"${id}"`)) return true;
      const cut = id.lastIndexOf("-");
      if (cut < 1) return false;
      const before = id.slice(0, cut);
      return (
        (app.includes(`}${id.slice(cut)}\``) || app.includes(`"${before}"`)) &&
        given(before)
      );
    };
    const unknown = parts.filter(
      // A drop-down's own parts start with the id it was given.
      ({ id }) => !id.startsWith("${this.id}") && !given(id),
    );
    expect(
      unknown.map(({ file, id }) => `${file}: ${id}`),
      "the app gives this testID",
    ).toEqual([]);
  });
});
