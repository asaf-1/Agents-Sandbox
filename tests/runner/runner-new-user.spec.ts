// Playwright's types, and its test tools with the [RESULT] block printed after
// every test.
import type { Page } from "@playwright/test";
import {
  expect,
  expected,
  test as base,
} from "../../framework/fixtures/resultBlock";
// Waiting for a run's verdict, and a run's button.
import { expectOutcome, runButton } from "../../framework/helpers/runner";
// A runner of the test's own, and the runner's way to hash a password.
import { startRunnerServer } from "../../framework/mobile/runnerServer";
import { hashPassword } from "../../test-runner/src/auth.js";

// A new person on the test runner's website, from the invite code to coming back
// another day (Asaf, 2026-12-20: "the create new user e2e workflow and other
// scenarios"). Each test has a runner of its own, set up like the live one: only
// invited people, and an owner whose account is in the runner's settings. The
// same in the phone app: tests/mobile-runner/new-user.spec.ts. Accounts kept in a
// database: runner-accounts-database.spec.ts.

const INVITE = "an-invite-code-for-tests-only-0002";
const PASSWORD = "new-person-pass-1";
const OWNER = "the-owner";

// The address of the test's own runner, stopped after the test.
const test = base.extend<{ runner: string }>({
  // Playwright wants the first argument written out, even when it is empty.
  // eslint-disable-next-line no-empty-pattern
  runner: async ({}, use) => {
    const server = await startRunnerServer({
      TR_SIGNUP_MODE: "invite",
      TR_INVITE_CODE: INVITE,
      TR_USERS: `${OWNER}:admin:${await hashPassword(PASSWORD)}`,
      TR_STUB_STEP_MS: "300",
    });
    await use(server.baseURL);
    await server.stop();
  },
});
// Nobody is signed in: the suite's own administrator is for the other specs.
test.use({ storageState: { cookies: [], origins: [] } });

// Fills Create account, as a person does, and sends it.
async function createAccount(
  page: Page,
  form: { username: string; password?: string; invite?: string },
): Promise<void> {
  await page.getByTestId("auth-tab-signup").click();
  await page.getByTestId("signup-username").fill(form.username);
  await page.getByTestId("signup-password").fill(form.password ?? PASSWORD);
  await page.getByTestId("signup-invite").fill(form.invite ?? INVITE);
  await page.getByTestId("signup-submit").click();
}

// Fills Sign in and sends it.
async function signIn(page: Page, username: string, password = PASSWORD) {
  await page.getByTestId("auth-tab-signin").click();
  await page.getByTestId("signin-username").fill(username);
  await page.getByTestId("signin-password").fill(password);
  await page.getByTestId("signin-submit").click();
}

// The page shows this person signed in.
const isIn = (page: Page, username: string, why: string) =>
  expect(page.getByTestId("session-username"), why).toHaveText(username);

test.describe("A new person on the test runner", () => {
  // The whole way: the account is made, used, left, and found again.
  test("creates an account with the invite code, runs a suite, signs out, and finds the run again", async ({
    page,
    runner,
  }) => {
    expected(
      "signed in at once as dana, a plain user with no Users tab; Smoke Test runs to Passed in her name; after signing out a wrong password is refused, and the right one shows the same run in History",
    );
    await test.step("create the account", async () => {
      await page.goto(runner);
      await createAccount(page, { username: "dana" });
      await isIn(page, "dana", "signed in at once");
      await expect(page.getByTestId("session-role"), "a plain user").toHaveText(
        "user",
      );
      await expect(
        page.getByTestId("tab-users"),
        "Users is for administrators",
      ).toHaveCount(0);
    });
    await test.step("start a suite and watch it pass", async () => {
      await page.getByTestId("tab-run").click();
      await runButton(page, "group-smoke").click();
      await page.getByTestId("run-confirm-start").click();
      await expectOutcome(page, /Passed/i);
    });
    // Her run in History. The runner is this test's own, so one run is hers.
    const herRun = page.getByTestId("history-row").filter({
      has: page.getByTestId("history-actor").filter({ hasText: "dana" }),
    });
    await test.step("sign out; a wrong password is refused", async () => {
      await page.getByTestId("signout-button").click();
      await expect(page.getByTestId("auth-screen")).toBeVisible();
      await signIn(page, "dana", "not-the-password");
      await expect(
        page.getByTestId("signin-error"),
        "the page says why",
      ).toHaveText("Invalid username or password.");
    });
    await test.step("sign in again: her run is there", async () => {
      await signIn(page, "dana");
      await isIn(page, "dana", "the account works another day");
      await page.getByTestId("tab-history").click();
      await expect(herRun, "one run in her name").toHaveCount(1);
      await expect(
        herRun.getByTestId("history-title"),
        "the suite she started",
      ).toHaveText("Smoke Test");
    });
  });

  // Every way to get the form wrong, each with its message, then right.
  test("gets the form wrong in every way, is told why each time, and then gets in", async ({
    page,
    runner,
  }) => {
    expected(
      "a short name, a name with a space, a short password, no code, a wrong code and the owner's name in capitals: six messages, nobody signed in; then the same form with a good name lets her in",
    );
    await page.goto(runner);
    const tries = [
      [{ username: "da" }, /3-32 characters/],
      [{ username: "dana smith" }, /letters, digits, dot, underscore/],
      [{ username: "dana", password: "too-short" }, /at least 10 characters/],
      [{ username: "dana", invite: "" }, /requires an invite code/],
      [{ username: "dana", invite: "not-the-code" }, /invite code/i],
      [{ username: OWNER.toUpperCase() }, /already taken/],
    ] as const;
    for (const [form, message] of tries) {
      await test.step(`${JSON.stringify(form)}`, async () => {
        await createAccount(page, form);
        await expect(
          page.getByTestId("signup-error"),
          "the form says what is wrong",
        ).toHaveText(message);
        await expect(
          page.getByTestId("runner-screen"),
          "nobody is let in",
        ).toBeHidden();
      });
    }
    await test.step("everything right", async () => {
      await createAccount(page, { username: "dana" });
      await isIn(page, "dana", "the same form lets her in");
    });
  });

  // The other side: whoever runs the runner sees who joined, and can end it.
  test("the administrator sees the new person, makes her an administrator, and can delete her account", async ({
    browser,
    page,
    runner,
  }) => {
    expected(
      "after a double click on Create account, Users lists dana once, a user, online; Make administrator signs her out and gives her the Users tab; after Delete she can't sign in",
    );
    // Her browser, apart from the owner's.
    const hers = await browser.newContext({ storageState: undefined });
    const dana = await hers.newPage();
    const rowOf = (name: string) =>
      page.getByTestId("user-row").filter({
        has: page.getByTestId("user-name").getByText(name, { exact: true }),
      });
    try {
      await test.step("dana signs up with a double click", async () => {
        await dana.goto(runner);
        await dana.getByTestId("auth-tab-signup").click();
        await dana.getByTestId("signup-username").fill("dana");
        await dana.getByTestId("signup-password").fill(PASSWORD);
        await dana.getByTestId("signup-invite").fill(INVITE);
        await dana.getByTestId("signup-submit").dblclick();
        await isIn(dana, "dana", "one account, signed in");
      });
      await test.step("the owner sees her in Users", async () => {
        await page.goto(runner);
        await signIn(page, OWNER);
        await page.getByTestId("tab-users").click();
        await expect(rowOf("dana"), "listed once").toHaveCount(1);
        await expect(
          rowOf("dana").getByTestId("user-role-value"),
          "a plain user",
        ).toHaveText("user");
        await expect(
          rowOf("dana").getByTestId("user-online"),
          "signed in now",
        ).toHaveText("online");
      });
      await test.step("the owner makes her an administrator", async () => {
        await rowOf("dana").getByTestId("user-role").click();
        await expect(
          rowOf("dana").getByTestId("user-role-value"),
          "the table says so",
        ).toHaveText("admin");
        await dana.reload();
        await signIn(dana, "dana");
        await expect(
          dana.getByTestId("tab-users"),
          "she now has the Users tab",
        ).toBeVisible();
      });
      await test.step("the owner deletes her account", async () => {
        await rowOf("dana").getByTestId("user-delete").click();
        await rowOf("dana").getByTestId("user-delete").click();
        await expect(rowOf("dana"), "gone from Users").toHaveCount(0);
        await dana.reload();
        await signIn(dana, "dana");
        await expect(
          dana.getByTestId("signin-error"),
          "her account is gone",
        ).toHaveText("Invalid username or password.");
      });
    } finally {
      await hers.close();
    }
  });
});
