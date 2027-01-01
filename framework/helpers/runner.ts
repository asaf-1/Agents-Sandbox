// Node's file and path tools.
import fs from "node:fs";
import path from "node:path";
// Playwright's expect, and the type of a request context.
import { expect, type APIRequestContext } from "@playwright/test";
// Adds a line to the running test's [RESULT] block.
import { fact } from "../fixtures/resultBlock";
// The runner's API.
import { RunnerApi, type Account } from "../runner/RunnerApi";

// What the test runner's own tests share: its two accounts, its catalog, and a
// reason of a test's own. The runner is started by
// config/playwright.runner.config.ts with GitHub stubbed, so every "run" is
// pretend and nothing reaches a pipeline. The steps on its pages are in
// framework/runner/steps.ts.

// The two accounts the setup project makes: an administrator and a plain user.
// They exist only on the local stub runner the suite starts.
export const ADMIN = {
  username: "runner-admin",
  password: "runner-admin-pass-1",
};
export const USER = { username: "runner-user", password: "runner-user-pass-1" };

// Where each role's saved session lives.
export const AUTH_DIR = path.join(".artifacts", "runner-auth");
export const ADMIN_STATE = path.join(AUTH_DIR, "admin.json");
export const USER_STATE = path.join(AUTH_DIR, "user.json");

// Signed out: a spec that wants the sign-in card starts from here.
export const SIGNED_OUT = { cookies: [], origins: [] };

// The repository root, two folders up from this file.
const ROOT = path.resolve(__dirname, "..", "..");

// One flow in the catalog, as the runner lists it.
interface CatalogFlow {
  id: string;
  kind: "group" | "spec" | "suite";
  name: string;
  label?: string;
  description: string;
  summary?: string;
  title?: string;
  path: string | null;
  testCount: number | null;
  // Its runner (playwright, pytest, k6…), a suite's heading, and its tags
  // (its area, then any tag all its tests share, like "ui-only").
  runner?: string;
  category?: string | null;
  tags?: string[];
}

// The committed catalog, which the stub serves to the runner unchanged, so a
// test can expect what the page shows against what the file says.
export function catalog(): { flows: CatalogFlow[] } {
  return JSON.parse(
    fs.readFileSync(
      path.join(ROOT, "scripts", "test-runner", "flow-catalog.json"),
      "utf8",
    ),
  );
}

// The curated groups (sanity, regression and the rest), from their own file.
export function groups(): { id: string; label: string; description: string }[] {
  return JSON.parse(
    fs.readFileSync(
      path.join(ROOT, "scripts", "test-runner", "flow-groups.json"),
      "utf8",
    ),
  ).groups;
}

// How many flows of one kind the catalog has.
export function countByKind(kind: CatalogFlow["kind"]): number {
  return catalog().flows.filter((flow) => flow.kind === kind).length;
}

// One flow by its id; throws when the catalog has no such flow.
export function flowById(id: string): CatalogFlow {
  const flow = catalog().flows.find((entry) => entry.id === id);
  if (!flow) throw new Error(`no flow ${id} in the catalog`);
  return flow;
}

// Signs in, or creates the account when it does not exist yet. The first
// account on a fresh runner becomes the administrator, which is why the setup
// project creates the admin before the user.
export async function signInOrUp(
  request: APIRequestContext,
  account: Account,
): Promise<void> {
  // The block names the account, never its password.
  fact("account", account.username);
  const api = new RunnerApi(request);
  const login = await api.logIn(account);
  if (login.ok()) return;

  // No such account yet: sign up instead.
  const signup = await api.signUp(account);
  expect(signup.status(), await signup.text()).toBe(201);
}

// Counts the reasons made by this worker, so two in the same millisecond differ.
let counter = 0;

// A reason no other test uses, so a run can be found again in History.
export function uniqueReason(prefix: string): string {
  counter += 1;
  return `${prefix} ${Date.now().toString(36)}-${process.pid}-${counter}`;
}
