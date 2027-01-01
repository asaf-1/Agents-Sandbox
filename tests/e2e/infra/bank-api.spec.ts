// Reads the bank's contract and the API classes.
import { readFileSync, readdirSync } from "node:fs";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";

// The guard on the shared place for API calls (framework/api, 2027-01-01): every
// address in the bank's contract (bank/openapi.json) has one method there, under
// the contract's own name, and no test writes an address by hand. Offline: it
// reads files.

// The classes for addresses the contract does not list: the test hooks, and the
// back office's sign-in, the docs page and the like.
const OUTSIDE = ["TestHooksApi.ts", "SiteApi.ts"];

// Where the tests of the bank's website and of the test runner's are, and the
// helpers they share. The runner has a class of its own for its API
// (framework/runner/RunnerApi.ts).
const FOLDERS = [
  "tests/backend",
  "tests/e2e",
  "tests/runner",
  "framework/helpers",
  "framework/runner",
];

// Every method of some API classes, with the verb and the address it sends.
function methods(files: string[]): Map<string, string> {
  const found = new Map<string, string>();
  for (const file of files) {
    const source = readFileSync(`framework/api/${file}`, "utf8");
    for (const match of source.matchAll(
      /^ {2}(\w+)\([^)]*\): Promise<APIResponse> \{\s*return this\.send\(\s*"(\w+)",\s*["`]([^"`]+)["`]/gm,
    )) {
      found.set(match[1], `${match[2]} ${match[3].replaceAll("${", "{")}`);
    }
  }
  return found;
}

test("every address in the bank's contract has a method in framework/api", () => {
  expected(
    "each operation in bank/openapi.json has a method of the same name that sends the same verb to the same address, and no method is left without one",
  );
  const contract = JSON.parse(readFileSync("bank/openapi.json", "utf8")) as {
    paths: Record<string, Record<string, { operationId?: string }>>;
  };
  // The contract, as name -> "verb address".
  const wanted = new Map<string, string>();
  for (const [address, verbs] of Object.entries(contract.paths)) {
    for (const [verb, operation] of Object.entries(verbs)) {
      if (operation.operationId) {
        wanted.set(operation.operationId, `${verb} ${address}`);
      }
    }
  }
  fact("addresses in the contract", wanted.size);
  expect(wanted.size, "the contract was read").toBeGreaterThan(100);
  const inContract = readdirSync("framework/api").filter(
    (file) => !OUTSIDE.includes(file),
  );
  expect(
    Object.fromEntries(methods(inContract)),
    "framework/api and the contract say the same",
  ).toEqual(Object.fromEntries(wanted));

  // The classes outside the contract hold only what it does not list.
  const outside = methods(OUTSIDE);
  fact("addresses outside the contract", outside.size);
  expect(outside.size, "they were read").toBeGreaterThan(5);
  const listed = new Set(wanted.values());
  expect(
    [...outside.values()].filter((address) => listed.has(address)),
    "an address in the contract belongs in its own class",
  ).toEqual([]);
});

// An address written by hand in a call goes stale by itself when the bank
// moves it; through framework/api it is changed in one place. The same for the
// test runner's own API.
test("no test and no helper writes a bank address, or one of the runner's, by hand", () => {
  expected(
    "no .get(\"/api/...\"), .post(...), .put(...), .patch(...), .delete(...) or .fetch(...) in the tests of the bank's website and of the runner's, nor in their helpers",
  );
  // A call that starts with an address of the bank's API.
  const byHand = /\.(get|post|put|patch|delete|head|fetch)\(\s*["'`]\/api\//g;
  const files = FOLDERS.flatMap((folder) =>
    readdirSync(folder, { recursive: true, encoding: "utf8" })
      .map((file) => `${folder}/${file.replaceAll("\\", "/")}`)
      // The infra checks are about files, and hold such lines as samples.
      .filter((file) => file.endsWith(".ts") && !file.includes("/infra/")),
  );
  fact("files read", files.length);
  expect(files.length, "the files were found").toBeGreaterThan(200);
  const found = files.flatMap((file) =>
    [...readFileSync(file, "utf8").matchAll(byHand)].map(
      (match) => `${file}: ${match[0]}`,
    ),
  );
  expect(
    found,
    "use new BankApi(request), or new RunnerApi(request) for the test runner",
  ).toEqual([]);
});
