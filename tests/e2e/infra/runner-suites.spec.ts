// Reads the bank's test files and the runner's suites.
import { existsSync, readFileSync, readdirSync } from "node:fs";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The runner's rule for which files a suite's filter picks, and its catalog.
import {
  buildArgv,
  findFlow,
  pythonTypeOf,
  readCatalog,
  specFilterPicks,
  toSpawn,
} from "../../../scripts/test-runner/catalog.js";

// The guard on the test runner's suites (scripts/test-runner/flow-groups.json):
// one suite per test type, the way a QA team's catalogue reads (Asaf,
// 2026-11-20), each under one of the runner's five headings. The bank's tests
// split three ways (API, End-to-End, Seeded Defect) by their folders and file
// names, so a new test file must land in exactly one of them, or the suite that
// should run it would quietly miss it.

// The suites as the file writes them.
type Group = {
  id: string;
  name: string;
  label: string;
  category?: string;
  specs?: string[];
};
const GROUPS: Group[] = JSON.parse(
  readFileSync("scripts/test-runner/flow-groups.json", "utf8"),
).groups;

// The headings the runner shows (test-runner/public/app.js SUITE_CATEGORIES).
const CATEGORIES = [
  "functional",
  "non-functional",
  "performance",
  "agents",
  "mobile",
];

// The folders, by kind of test, that hold the bank's own test files.
const BANK_FOLDERS = [
  "tests/backend/api",
  "tests/e2e/smoke",
  "tests/e2e/sanity",
  "tests/e2e/functional/positive",
  "tests/e2e/functional/negative",
  "tests/e2e/non-functional",
];

// Whether a path is one of the bank's own test files: api-*, bank-* or react-*
// in those folders. The canary is the Smoke Test suite's own.
function isBankFile(file: string): boolean {
  const cut = file.lastIndexOf("/");
  const name = file.slice(cut + 1);
  return (
    BANK_FOLDERS.includes(file.slice(0, cut)) &&
    /^(api|bank|react)-.*\.spec\.ts$/.test(name) &&
    name !== "bank-canary.spec.ts"
  );
}

// Whether a suite's spec filters pick this file, by the runner's own rule.
function picks(group: Group, file: string): boolean {
  return (group.specs || []).some((filter) => specFilterPicks(filter, file));
}

// A function's text without its comments and spaces, to compare two copies.
function bodyOf(source: string, name: string): string {
  const start = source.indexOf(`function ${name}(`);
  const end = source.indexOf("\n}\n", start);
  return source
    .slice(start, end)
    .replace(/\/\/.*$/gm, "")
    .replace(/\s+/g, "");
}

test.describe("Test runner suites (guard)", () => {
  // Every suite sits under a heading, with a name and a label no other has.
  test("every suite has a heading, and no two share a name or a label", async () => {
    expected(
      "each suite's category is functional, non-functional, performance or agents; names and labels unique",
    );
    fact("suites", GROUPS.length);
    await test.step("a heading each", () => {
      for (const group of GROUPS) {
        expect(
          CATEGORIES,
          `${group.id} is under one of the runner's headings`,
        ).toContain(group.category);
      }
    });
    await test.step("unique names and labels", () => {
      const names = GROUPS.map((group) => group.name);
      const labels = GROUPS.map((group) => group.label);
      expect(new Set(names).size, "no two suites share a name").toBe(
        names.length,
      );
      expect(new Set(labels).size, "no two suites share a label").toBe(
        labels.length,
      );
    });
  });

  // The bank's test files split three ways, with none left out and none
  // counted twice.
  test("each bank test file belongs to exactly one of API, End-to-End and Seeded Defect", async () => {
    expected(
      "every api-, bank- and react- spec in the folders by kind is picked by exactly one of group-api, group-e2e and group-seeded-defects",
    );
    const three = ["group-api", "group-e2e", "group-seeded-defects"].map((id) =>
      GROUPS.find((group) => group.id === id)!,
    );
    const files = BANK_FOLDERS.flatMap((folder) =>
      readdirSync(folder).map((file) => `${folder}/${file}`),
    ).filter(isBankFile);
    fact("bank test files", files.length);
    expect(files.length, "the folders were read").toBeGreaterThan(100);
    for (const file of files) {
      const owners = three.filter((group) => picks(group, file));
      expect(
        owners.map((group) => group.id),
        `${file} belongs to exactly one bank suite`,
      ).toHaveLength(1);
    }
  });

  // The counts the runner shows are the tests the suite runs: the three bank
  // suites' counts add up to every bank test, the contract tests included,
  // so a filter that picks nothing (an E2E suite of 0 tests, 2026-11-20)
  // can't pass unseen.
  test("the API, End-to-End and Seeded Defect counts add up to every bank test", async () => {
    expected(
      "each of the three counts above 0; together they equal the tests in the bank's own files",
    );
    const flows = readCatalog().flows;
    const count = (id: string) =>
      flows.find((flow: { id: string }) => flow.id === id).testCount as number;
    const bankTests = flows
      .filter(
        (flow: { kind: string; path: string }) =>
          flow.kind === "spec" && isBankFile(flow.path),
      )
      .reduce(
        (total: number, flow: { testCount: number }) => total + flow.testCount,
        0,
      );
    const api = count("group-api");
    const e2e = count("group-e2e");
    const seeded = count("group-seeded-defects");
    fact(
      "api / e2e / seeded / all",
      `${api} / ${e2e} / ${seeded} / ${bankTests}`,
    );
    for (const [name, value] of [
      ["API", api],
      ["End-to-End", e2e],
      ["Seeded Defect", seeded],
    ] as const) {
      expect(value, `the ${name} suite runs some tests`).toBeGreaterThan(0);
    }
    expect(api + e2e + seeded, "together they are every bank test").toBe(
      bankTests,
    );
  });

  // The Python tests sit in the same categories, each file in its own type's
  // suite by its name (Asaf, 2026-12-01: "each test type goes to his
  // category", and a new file must land there by itself).
  test("each Python test file belongs to exactly one Python suite, by its name, and the counts add up", async () => {
    expected(
      "every tests/python/test_*.py is in exactly one of group-python-api (names ending _api.py) and group-python-e2e (the rest); both under Functional; their counts > 0 and together every Python test",
    );
    const flows = readCatalog().flows as {
      id: string;
      category: string;
      specs: string[];
      testCount: number;
    }[];
    const suites = ["group-python-api", "group-python-e2e"].map((id) =>
      flows.find((flow) => flow.id === id)!,
    );
    const files = readdirSync("tests/python")
      .filter((file) => /^test_\w+\.py$/.test(file))
      .map((file) => `tests/python/${file}`);
    fact("python test files", files);

    await test.step("each file in exactly one suite, the one its name says", () => {
      for (const file of files) {
        const owners = suites.filter((suite) => suite.specs.includes(file));
        expect(
          owners.map((suite) => suite.id),
          `${file} belongs to the ${pythonTypeOf(file)} suite only`,
        ).toEqual([`group-python-${pythonTypeOf(file)}`]);
      }
    });

    await test.step("both under the Functional heading, next to API and End-to-End", () => {
      for (const suite of suites) {
        expect(suite.category, `${suite.id} is under Functional`).toBe(
          "functional",
        );
      }
    });

    await test.step("the counts add up to every Python test", () => {
      const all = files.reduce(
        (total, file) =>
          total +
          (readFileSync(file, "utf8").match(/^\s*def test_\w+\s*\(/gm) || [])
            .length,
        0,
      );
      fact(
        "api / e2e / all",
        `${suites[0].testCount} / ${suites[1].testCount} / ${all}`,
      );
      for (const suite of suites) {
        expect(suite.testCount, `${suite.id} runs some tests`).toBeGreaterThan(
          0,
        );
      }
      expect(
        suites[0].testCount + suites[1].testCount,
        "together they are every Python test",
      ).toBe(all);
    });
  });

  // The Unit suite runs exactly what npm run test:unit runs, and a Python suite
  // what npm run test:py runs, on its own files. The Unit suite failed from
  // 2026-11-19 to 2026-12-19: its settings file had moved and its command did
  // not name it.
  test("the Unit and Python suites run the same commands as npm run test:unit and test:py", () => {
    expected(
      "group-unit: npm run test:unit's command, with a settings file that exists; group-python-e2e: scripts/python/test.js with its files, started with Node and no shell; no browser setting or address",
    );
    const unit = buildArgv(findFlow(readCatalog(), "group-unit"), {});
    const { scripts } = JSON.parse(readFileSync("package.json", "utf8"));
    fact("unit command", unit.join(" "));
    expect(unit.join(" "), "the same command as npm run test:unit").toBe(
      scripts["test:unit"],
    );
    expect(
      existsSync(unit[unit.indexOf("--config") + 1]),
      "the settings file it names is there",
    ).toBe(true);

    const flow = findFlow(readCatalog(), "group-python-e2e");
    const argv = buildArgv(flow, {});
    const { args } = toSpawn(argv);
    fact("command", argv.join(" "));
    expect(argv, "the Python run script, then the suite's files").toEqual([
      "py-test",
      ...flow.specs,
    ]);
    expect(
      args[0].replace(/\\/g, "/"),
      "started as node scripts/python/test.js",
    ).toMatch(/scripts\/python\/test\.js$/);
    expect(flow.needsApp, "it starts its own bank").toBe(false);
  });

  // The phone app's tests (tests/mobile) have a heading of their own (Asaf,
  // 2026-12-14: "it need to be his own category yes"): every phone test file
  // lands in its suite by itself, by the folder of its type (2027-01-01), and
  // each suite runs the same script as npm run test:mobile, never a browser or a
  // deployed address.
  test("each phone test file belongs to exactly one Mobile suite, the counts add up, and each runs npm run test:mobile's script", async () => {
    expected(
      "every tests/mobile *.spec.ts is in the suite of its folder (smoke, sanity, or functional for the rest) and every test_*.py in group-mobile-python; all under Mobile; their counts are every it( and def test_; each runs scripts/mobile/test.js with its --suite (--py for Python) and no app served",
    );
    const flows = readCatalog().flows as {
      id: string;
      category: string;
      specs: string[];
      testCount: number;
      needsApp: boolean;
      runner: string;
      suite?: string;
    }[];
    // Each suite, and the folders whose files are its own.
    const owns: Record<string, RegExp> = {
      "group-mobile": /^tests\/mobile\/(functional|non-functional)\/.*\.ts$/,
      "group-mobile-smoke": /^tests\/mobile\/smoke\/.*\.ts$/,
      "group-mobile-sanity": /^tests\/mobile\/sanity\/.*\.ts$/,
      "group-mobile-python": /\.py$/,
    };
    const suites = Object.keys(owns).map((id) =>
      flows.find((flow) => flow.id === id)!,
    );
    const files = readdirSync("tests/mobile", {
      recursive: true,
      encoding: "utf8",
    })
      .map((file) => `tests/mobile/${file.replaceAll("\\", "/")}`)
      .filter((file) => /\.spec\.ts$|\/test_\w+\.py$/.test(file));
    fact("phone test files", files.length);

    await test.step("each file in exactly one suite, by its kind", () => {
      for (const file of files) {
        const owners = suites.filter((suite) => suite.specs.includes(file));
        expect(
          owners.map((suite) => suite.id),
          `${file} belongs to one phone suite`,
        ).toEqual(Object.keys(owns).filter((id) => owns[id].test(file)));
        expect(owners, `${file} is in the folder of a type`).toHaveLength(1);
      }
    });

    await test.step("all under the Mobile heading", () => {
      for (const suite of suites) {
        expect(suite.category, `${suite.id} is under Mobile`).toBe("mobile");
      }
    });

    await test.step("the counts are every phone test", () => {
      for (const suite of suites) {
        const tests = files
          .filter((file) => owns[suite.id].test(file))
          .reduce(
            (total, file) =>
              total +
              (
                readFileSync(file, "utf8").match(
                  file.endsWith(".py")
                    ? /^\s*def test_\w+\s*\(/gm
                    : /^\s*it\(\s*["'`]/gm,
                ) || []
              ).length,
            0,
          );
        fact(suite.id, tests);
        expect(tests, `${suite.id} has tests`).toBeGreaterThan(0);
        expect(suite.testCount, `${suite.id}'s count`).toBe(tests);
      }
    });

    await test.step("each runs scripts/mobile/test.js, with Node and no shell, and no app served", () => {
      for (const suite of suites) {
        const argv = buildArgv(suite, {});
        const { args } = toSpawn(argv);
        expect(argv, `${suite.id}'s command`).toEqual(
          suite.runner === "appium-python"
            ? ["mobile-test", "--py"]
            : ["mobile-test", "--suite", suite.suite],
        );
        expect(
          args[0].replace(/\\/g, "/"),
          "started as node scripts/mobile/test.js",
        ).toMatch(/scripts\/mobile\/test\.js$/);
        expect(suite.needsApp, "it starts its own bank").toBe(false);
      }
    });
  });

  // The runner app ships on its own, so its stub keeps a copy of the rule:
  // the two must stay the same.
  test("the runner app's copy of the filter rule matches the catalog's", () => {
    expected(
      "specFilterPicks in test-runner/src/github-stub.js is the same code as in scripts/test-runner/catalog.js",
    );
    const original = bodyOf(
      readFileSync("scripts/test-runner/catalog.js", "utf8"),
      "specFilterPicks",
    );
    const copy = bodyOf(
      readFileSync("test-runner/src/github-stub.js", "utf8"),
      "specFilterPicks",
    );
    expect(original.length, "the rule is found").toBeGreaterThan(50);
    expect(copy, "the stub's copy is the same code").toBe(original);
  });

  // A run on GitHub prints each test's [RESULT] block in its log, which the
  // runner app's console shows: "blob" alone prints nothing per test (Asaf,
  // 2026-11-20: "can u make the result blocks there too?").
  test("a Playwright suite run on GitHub prints each test's [RESULT] block in its log", () => {
    expected(
      "group-smoke's command ends --reporter=blob,list (the merged report's file, and each test's line and block in the log); a run asked for 'list' keeps list",
    );
    const flow = findFlow(readCatalog(), "group-smoke");
    const onGithub = buildArgv(flow, {});
    fact("command", onGithub.join(" "));
    expect(
      onGithub,
      "the report file and the log's per-test lines with their blocks",
    ).toContain("--reporter=blob,list");
    expect(
      buildArgv(flow, { reporter: "list" }),
      "a run asked for the list reporter keeps it",
    ).toContain("--reporter=list");
  });
});
