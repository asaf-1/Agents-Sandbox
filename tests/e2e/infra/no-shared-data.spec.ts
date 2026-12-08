// Node's file and path tools.
import fs from "node:fs";
import path from "node:path";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";

// The guard on the iron rule, "no two tests share data, whatever their type"
// (the user's, 2026-12-07; md/plans/no-shared-data-plan.md, Part 4). Every
// test file of every kind (Playwright, Python, k6, bug hunt, tracing, visual)
// and the k6 helpers are read, and each of these fails the run:
//
// - changing one of the shop's own products (sku-001 to sku-048): buying,
//   restocking or putting one in a cart, by API, GraphQL, Python or k6, or a
//   page test that opens one and uses its buy or restock panel. A test makes
//   a product of its own instead (ownProduct);
// - a run key written as a fixed string, which two copies of a test share
//   (runKey=global is the one exception: it is only read, to prove nobody
//   writes there);
// - test.info().testId used for anything, the same for every copy of a test;
// - a fixed email for a new person, which a second run against the same
//   database would find taken (the demo people's addresses are read-only).
//
// Seeded data stays readable: a test may look at the shop's own 48 or sign in
// as a demo person, never change them. Offline: it reads files and checks
// text, in under a second.

// The repository root, three folders up from this file.
const ROOT = path.resolve(__dirname, "..", "..", "..");
// This file, which spells out every pattern it looks for.
const SELF = "tests/e2e/infra/no-shared-data.spec.ts";

// Every file under a folder, at any depth, as a path from the root.
function filesUnder(dir: string): string[] {
  return fs
    .readdirSync(path.join(ROOT, dir), { withFileTypes: true })
    .flatMap((entry) => {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) {
        return ["node_modules", "__pycache__"].includes(entry.name)
          ? []
          : filesUnder(rel);
      }
      return [rel];
    });
}

// A file's text without its comments, so a note that names a pattern (as
// this one does) is never mistaken for code.
function code(source: string, file: string): string {
  const marker = file.endsWith(".py") ? "#" : "//";
  return source
    .split("\n")
    .filter((line) => !line.trim().startsWith(marker))
    .join("\n");
}

// Each rule: its name, and the patterns that break it.
const RULES: { name: string; patterns: RegExp[] }[] = [
  {
    name: "changes one of the shop's own products",
    patterns: [
      // setStock(admin, "sku-010", 5), buy(request, "sku-010"), and the rest.
      /\b(setStock|buy|addToCart|buyOne|add_to_cart)\(\s*(?:[\w.]+\s*,\s*)?["'`]sku-\d{3}/,
      // A cart body or a GraphQL argument naming one.
      /productId["']?\s*:\s*\\?["'`]sku-\d{3}/,
      // The Admin's restock address, or GraphQL's restock.
      /\/admin\/shop\/products\/sku-\d{3}/,
      /restockProduct\(\s*id:\s*\\?["'`]sku-\d{3}/,
      // k6 buying from the shop's own list.
      /\bbuyableProducts\b/,
    ],
  },
  {
    name: "uses a run key written as a fixed string",
    patterns: [
      // ?runKey=orders-flaky in an address (runKey=${...} and global are fine).
      /runKey=(?!global\b)[A-Za-z0-9]/,
      // armFlags(request, "contract-drift", ...).
      /armFlags\(\s*[\w.]+\s*,\s*["']/,
      // { runKey: "users-stale" } or Python's {"runKey": "users-stale"}.
      /["']?runKey["']?\s*:\s*["'](?!global["'])/,
    ],
  },
  {
    name: "uses test.info().testId (the same for every copy of a test)",
    patterns: [/test\.info\(\)\.testId/],
  },
  {
    name: "signs up a fixed email (a second run finds it taken)",
    patterns: [
      // email: "dana@example.test": a plain address other than the demo
      // people's (a mailto: link is not a sign-up). playgroundbank.test is the
      // old demo domain, written into a database of the test's own.
      /email["']?\s*:\s*["'][A-Za-z0-9._+-]+@(?!sandboxbank\.test|demo\.local|playgroundbank\.test)[^"']*["']/,
    ],
  },
];

// What breaks the rules in one file's text, as short lines.
function problems(source: string, file: string): string[] {
  const text = code(source, file);
  const found: string[] = [];
  for (const rule of RULES) {
    if (rule.patterns.some((pattern) => pattern.test(text))) {
      found.push(rule.name);
    }
  }
  // A page test that opens one of the shop's own products and then buys or
  // restocks from its panel.
  if (
    /\/app\/products\/sku-\d{3}/.test(text) &&
    /["'`](buy-add|restock-save|restock-stock)["'`]/.test(text)
  ) {
    found.push("buys or restocks one of the shop's own products on its page");
  }
  return found;
}

// The files the rule covers: every test of every kind, and k6's helpers.
function testFiles(): string[] {
  return [...filesUnder("tests"), ...filesUnder("framework/k6")].filter(
    (file) => /\.(ts|js|py)$/.test(file) && file !== SELF,
  );
}

test.describe("The iron rule: no two tests share data", () => {
  // The check catches each way of sharing, so the real check below can't
  // pass by finding nothing.
  test("the check finds each way a test could share data", () => {
    expected(
      "a made-up file with each break is caught once per rule; a clean one, a comment naming a pattern, runKey=global and the demo emails are not",
    );
    const broken = [
      'await setStock(admin, "sku-010", 5);',
      'await page.goto("/app/orders?runKey=orders-flaky");',
      "const runKey = test.info().testId;",
      'await request.post("/api/bank/register", { data: { email: "dana@example.test" } });',
      'await page.goto("/app/products/sku-020");',
      'await page.getByTestId("buy-add").click();',
    ].join("\n");
    const caught = problems(broken, "tests/e2e/app/made-up.spec.ts");
    fact("caught", caught);
    expect(caught, "every break is caught").toEqual([
      "changes one of the shop's own products",
      "uses a run key written as a fixed string",
      "uses test.info().testId (the same for every copy of a test)",
      "signs up a fixed email (a second run finds it taken)",
      "buys or restocks one of the shop's own products on its page",
    ]);

    // Each other form, one at a time.
    const forms: [string, string, string][] = [
      ['await buy(request, "sku-028");', "spec.ts", RULES[0].name],
      ['client.add_to_cart("sku-028")', "test_x.py", RULES[0].name],
      [
        "'mutation { addToCart(productId: \"sku-017\") { itemCount } }'",
        "spec.ts",
        RULES[0].name,
      ],
      [
        'await admin.patch("/api/bank/admin/shop/products/sku-033", {});',
        "spec.ts",
        RULES[0].name,
      ],
      ["products: buyableProducts(),", "load.js", RULES[0].name],
      [
        'await armFlags(request, "contract-drift", {});',
        "spec.ts",
        RULES[1].name,
      ],
      ['data: { runKey: "users-stale", flags }', "spec.ts", RULES[1].name],
      ['data={"runKey": "py-fixed"}', "test_x.py", RULES[1].name],
    ];
    for (const [line, file, rule] of forms) {
      expect(problems(line, file), line).toEqual([rule]);
    }

    const clean = [
      '// Never setStock(admin, "sku-010", 5) or runKey=orders-flaky here.',
      "const product = await ownProduct(request, { stock: 5 });",
      "await buy(request, product.id);",
      "await page.goto(`/app/orders?runKey=${runKey}`);",
      'await request.get("/api/test/flags?runKey=global");',
      'await signIn(request, "maya@sandboxbank.test");',
      'await page.goto("/app/products/sku-001");',
      'await expect(page.getByTestId("product-name")).toBeVisible();',
    ].join("\n");
    expect(
      problems(clean, "tests/e2e/app/clean.spec.ts"),
      "the clean file has nothing to report",
    ).toEqual([]);
    expect(
      problems(
        '# Never add_to_cart("sku-028") here.',
        "tests/python/test_x.py",
      ),
      "a Python comment is not code",
    ).toEqual([]);
    expect(
      problems('email: "mailto:someone@example.com",', "spec.ts"),
      "a mailto: link is not a sign-up",
    ).toEqual([]);
  });

  // Every test of every kind keeps to the rule.
  test("no test of any kind shares data", () => {
    expected(
      "every test file (Playwright, Python, k6, bug hunt, tracing, visual) and k6's helpers keep to the rule: nothing to report",
    );
    const files = testFiles();
    fact("files read", files.length);
    expect(files.length, "the test files are found").toBeGreaterThan(100);
    expect(
      files.some((file) => file.endsWith(".py")),
      "Python's tests are read",
    ).toBe(true);
    expect(
      files.some((file) => file.startsWith("tests/k6/")),
      "k6's tests are read",
    ).toBe(true);
    const wrong = files.flatMap((file) =>
      problems(fs.readFileSync(path.join(ROOT, file), "utf8"), file).map(
        (problem) => `${file}: ${problem}`,
      ),
    );
    fact("wrong", wrong);
    expect(wrong, wrong.join("\n")).toEqual([]);
  });
});
