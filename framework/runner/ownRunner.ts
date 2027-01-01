// A test runner of one test's own, set up like the live one: only invited
// people can sign up, and one owner, an administrator, is in its settings. A
// test that changes accounts or cancels runs uses one, so nothing it does is
// ever seen by another test. It starts in about a tenth of a second.
//
//   const test = base.extend<OwnRunner>(ownRunner);
//   test.use({ storageState: SIGNED_OUT });
//
// The page opens it by itself: `goto("/")` goes to this runner.

// Playwright's types for a set of fixtures.
import type {
  APIRequestContext,
  Fixtures,
  PlaywrightTestArgs,
  PlaywrightTestOptions,
  PlaywrightWorkerArgs,
  PlaywrightWorkerOptions,
} from "@playwright/test";
import { expect } from "@playwright/test";
// A Postgres of a test's own.
import { PgliteServer } from "../helpers/pgliteServer";
// Starts test-runner/server.js on a free port, with GitHub replaced by a stub.
import { startRunnerServer } from "../mobile/runnerServer";
// The runner's own way to hash a password.
import { hashPassword } from "../../test-runner/src/auth.js";
// The runner's API.
import { RunnerApi } from "./RunnerApi";

// The invite code, everybody's password, and the owner's name. They exist only
// on these runners.
export const INVITE = "an-invite-code-for-tests-only-0001";
export const PASSWORD = "own-runner-pass-1";
export const OWNER = "the-owner";

// A running runner: its address, its log so far, and the way to stop it.
export type Runner = Awaited<ReturnType<typeof startRunnerServer>>;

// Starts one: invited people only, and the owner. `settings` go over these.
export async function startInvitedRunner(
  settings: Record<string, string> = {},
): Promise<Runner> {
  return startRunnerServer({
    TR_SIGNUP_MODE: "invite",
    TR_INVITE_CODE: INVITE,
    TR_USERS: `${OWNER}:admin:${await hashPassword(PASSWORD)}`,
    ...settings,
  });
}

// Signs the owner in, in this browser.
export async function signInOwner(request: APIRequestContext): Promise<void> {
  const answer = await new RunnerApi(request).logIn({
    username: OWNER,
    password: PASSWORD,
  });
  expect(answer.status(), "the owner is signed in").toBe(200);
}

// What a test gets: the runner's address, and how long one step of a pretend
// run takes (five steps and it is over). Short, unless a test has to catch a run
// while it goes.
export type OwnRunner = { stepMs: string; runner: string };

export const ownRunner: Fixtures<
  OwnRunner,
  object,
  PlaywrightTestArgs & PlaywrightTestOptions,
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
> = {
  stepMs: ["300", { option: true }],
  runner: async ({ stepMs }, use) => {
    const server = await startInvitedRunner({ TR_STUB_STEP_MS: stepMs });
    await use(server.baseURL);
    await server.stop();
  },
  // Every page and every call of the test goes to this runner.
  baseURL: async ({ runner }, use) => {
    await use(runner);
  },
};

// A person's browser on a runner: their own cookies.
export type Person = APIRequestContext;

// What a test about accounts kept in a database gets: a database of its own (a
// real Postgres inside the test, never Neon), a way to start runners on it, and
// a way to open a browser on one. All of it is stopped after the test.
export type OwnDatabase = {
  database: PgliteServer;
  start: (settings?: Record<string, string>) => Promise<Runner>;
  visit: (runner: Runner, from?: Person) => Promise<Person>;
};

export const ownDatabase: Fixtures<
  OwnDatabase,
  object,
  PlaywrightTestArgs & PlaywrightTestOptions,
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
> = {
  // Playwright wants the first argument written out, even when it is empty.
  // eslint-disable-next-line no-empty-pattern
  database: async ({}, use) => {
    const database = await PgliteServer.start();
    await use(database);
    await database.stop();
  },
  start: async ({ database }, use) => {
    const started: Runner[] = [];
    await use(async (settings = {}) => {
      const runner = await startInvitedRunner({
        TR_DATABASE_URL: database.url,
        ...settings,
      });
      started.push(runner);
      return runner;
    });
    for (const runner of started) await runner.stop();
  },
  visit: async ({ playwright }, use) => {
    const opened: Person[] = [];
    await use(async (runner, from) => {
      // The same person on another runner keeps their cookies.
      const person = await playwright.request.newContext({
        baseURL: runner.baseURL,
        storageState: from ? await from.storageState() : undefined,
      });
      opened.push(person);
      return person;
    });
    for (const person of opened) await person.dispose();
  },
};
