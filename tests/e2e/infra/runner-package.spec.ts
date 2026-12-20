// Reads files.
import { readFileSync } from "node:fs";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";

// The test runner ships alone, built from test-runner/ only. It has one npm
// package, `pg`, for a runner that keeps its accounts in a database
// (test-runner/src/database.js). Only a file is read here.

// A JSON file, and the first number of a version or a range ("^8.23.1" → 8).
const json = (file: string) => JSON.parse(readFileSync(file, "utf8"));
const major = (version: string) => Number(/\d+/.exec(version)?.[0]);

test("the test runner has one package, pinned, the same Postgres client as the bank", () => {
  expected(
    "test-runner/package.json: dependencies holds only pg, at an exact version; its lock file has that version; its major is the bank's; the Dockerfile installs from the lock file",
  );
  const { dependencies, devDependencies } = json("test-runner/package.json");
  fact("packages", dependencies);
  expect(
    Object.keys(dependencies),
    "a second package is a decision, not a side effect",
  ).toEqual(["pg"]);
  expect(devDependencies, "nothing only for development").toBeUndefined();
  expect(dependencies.pg, "an exact version").toMatch(/^\d+\.\d+\.\d+$/);

  const lock = json("test-runner/package-lock.json").packages;
  expect(lock["node_modules/pg"].version, "the lock file agrees").toBe(
    dependencies.pg,
  );
  expect(
    major(dependencies.pg),
    "the same major as the bank's, in package.json",
  ).toBe(major(json("package.json").dependencies.pg));

  expect(
    readFileSync("test-runner/Dockerfile", "utf8"),
    "the image installs exactly the lock file",
  ).toContain("npm ci --omit=dev");
});
