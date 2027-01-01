// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test as base,
} from "../../../../framework/fixtures/resultBlock";
// A runner of the test's own, and what is on it.
import {
  INVITE,
  OWNER,
  PASSWORD,
  ownRunner,
  type OwnRunner,
} from "../../../../framework/runner/ownRunner";
// A signed-out start.
import { SIGNED_OUT } from "../../../../framework/helpers/runner";
// The steps these tests share with others.
import {
  createAccount,
  expectOutcome,
  expectSignedIn,
  signInAs,
} from "../../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../../framework/runner/pom/shell/RunnerShell";
import { RunQuestion } from "../../../../framework/runner/pom/shell/RunQuestion";
import { SignInPage } from "../../../../framework/runner/pom/SignInPage";
import { RunPage } from "../../../../framework/runner/pom/RunPage";
import { HistoryPage } from "../../../../framework/runner/pom/HistoryPage";
import { UsersPage } from "../../../../framework/runner/pom/UsersPage";

// A new person on the test runner's website, from the invite code to coming back
// another day (Asaf, 2026-12-20: "the create new user e2e workflow and other
// scenarios"). Each test has a runner of its own, set up like the live one: only
// invited people, and an owner whose account is in the runner's settings. The
// same in the phone app: tests/mobile-runner/functional/positive/new-user.spec.ts. Accounts kept in a
// database: runner-accounts-website.spec.ts. The form
// filled in wrong: runner-new-user-negative.spec.ts.

// Each test's own runner, where nobody is signed in: the suite's own
// administrator is for the other specs.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT });

test.describe("A new person on the test runner", () => {
  // The whole way: the account is made, used, left, and found again.
  test("creates an account with the invite code, runs a suite, signs out, and finds the run again", async ({
    page,
  }) => {
    expected(
      "signed in at once as dana, a plain user with no Users tab; Smoke Test runs to Passed in her name; after signing out a wrong password is refused, and the right one shows the same run in History",
    );
    const shell = new RunnerShell(page);
    const question = new RunQuestion(page);
    const signInPage = new SignInPage(page);
    const runPage = new RunPage(page);
    const historyPage = new HistoryPage(page);

    await test.step("create the account", async () => {
      await signInPage.goto();
      await createAccount(page, {
        username: "dana",
        password: PASSWORD,
        invite: INVITE,
      });
      await expectSignedIn(page, "dana", "signed in at once");
      await expect(shell.role, "a plain user").toHaveText("user");
      await expect(
        shell.tab("users"),
        "Users is for administrators",
      ).toHaveCount(0);
    });
    await test.step("start a suite and watch it pass", async () => {
      await shell.tab("run").click();
      await runPage.runButton("group-smoke").click();
      await question.startButton.click();
      await expectOutcome(page, /Passed/i);
    });
    // Her run in History. The runner is this test's own, so one run is hers.
    const herRun = historyPage.rowsStartedBy("dana");
    await test.step("sign out; a wrong password is refused", async () => {
      await shell.signOutButton.click();
      await expect(signInPage.root).toBeVisible();
      await signInAs(page, "dana", "not-the-password");
      await expect(signInPage.error, "the page says why").toHaveText(
        "Invalid username or password.",
      );
    });
    await test.step("sign in again: her run is there", async () => {
      await signInAs(page, "dana", PASSWORD);
      await expectSignedIn(page, "dana", "the account works another day");
      await shell.tab("history").click();
      await expect(herRun, "one run in her name").toHaveCount(1);
      await expect(
        historyPage.titleIn(herRun),
        "the suite she started",
      ).toHaveText("Smoke Test");
    });
  });

  // The other side: whoever runs the runner sees who joined, and can end it.
  test("the administrator sees the new person, makes her an administrator, and can delete her account", async ({
    browser,
    baseURL,
    page,
  }) => {
    expected(
      "after a double click on Create account, Users lists dana once, a user, online; Make administrator signs her out and gives her the Users tab; after Delete she can't sign in",
    );
    const shell = new RunnerShell(page);
    const signInPage = new SignInPage(page);
    const usersPage = new UsersPage(page);

    // Her browser, apart from the owner's.
    const hers = await browser.newContext({
      baseURL,
      storageState: SIGNED_OUT,
    });
    const dana = await hers.newPage();
    const herSignIn = new SignInPage(dana);
    try {
      await test.step("dana signs up with a double click", async () => {
        await herSignIn.goto();
        await herSignIn.fillAccount({
          username: "dana",
          password: PASSWORD,
          invite: INVITE,
        });
        await herSignIn.createButton.dblclick();
        await expectSignedIn(dana, "dana", "one account, signed in");
      });
      await test.step("the owner sees her in Users", async () => {
        await signInPage.goto();
        await signInAs(page, OWNER, PASSWORD);
        await shell.tab("users").click();
        await expect(usersPage.row("dana"), "listed once").toHaveCount(1);
        await expect(usersPage.roleOf("dana"), "a plain user").toHaveText(
          "user",
        );
        await expect(usersPage.onlineOf("dana"), "signed in now").toHaveText(
          "online",
        );
      });
      await test.step("the owner makes her an administrator", async () => {
        await usersPage.roleButton("dana").click();
        await expect(usersPage.roleOf("dana"), "the table says so").toHaveText(
          "admin",
        );
        await dana.reload();
        await signInAs(dana, "dana", PASSWORD);
        await expect(
          new RunnerShell(dana).tab("users"),
          "she now has the Users tab",
        ).toBeVisible();
      });
      await test.step("the owner deletes her account", async () => {
        await usersPage.deleteButton("dana").click();
        await usersPage.deleteButton("dana").click();
        await expect(usersPage.row("dana"), "gone from Users").toHaveCount(0);
        await dana.reload();
        await signInAs(dana, "dana", PASSWORD);
        await expect(herSignIn.error, "her account is gone").toHaveText(
          "Invalid username or password.",
        );
      });
    } finally {
      await hers.close();
    }
  });
});
