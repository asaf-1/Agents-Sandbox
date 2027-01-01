// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test as base,
} from "../../../../framework/fixtures/resultBlock";
// A database of the test's own, and runners that start and stop on it.
import {
  INVITE,
  PASSWORD,
  ownDatabase,
  type OwnDatabase,
} from "../../../../framework/runner/ownRunner";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../../framework/runner/pom/shell/RunnerShell";
import { SignInPage } from "../../../../framework/runner/pom/SignInPage";

// Accounts kept in a database, through the website, the way a person does it: the
// runner restarts, and nobody has to sign in again. The same through the API, and
// everything else about it: tests/runner/api/runner-accounts-database.spec.ts.

// Each test's own database, and the runners it starts on it.
const test = base.extend<OwnDatabase>(ownDatabase);

test.describe("An account kept in a database, on the website", () => {
  // The same through the website, the way a person does it.
  test("on the website: create an account with the invite code, and stay signed in when the runner restarts", async ({
    page,
    start,
  }) => {
    expected(
      "Create account with a name, a password and the invite code opens the Dashboard as dana; the runner restarts; after a reload she is still on the Dashboard, signed in as dana",
    );
    const shell = new RunnerShell(page);
    const signInPage = new SignInPage(page);

    const first = await start();
    await page.goto(first.baseURL);
    await test.step("create the account", async () => {
      await signInPage.fillAccount({
        username: "dana",
        password: PASSWORD,
        invite: INVITE,
      });
      await signInPage.createButton.click();
      await expect(shell.username, "the new account is signed in").toHaveText(
        "dana",
      );
    });
    await test.step("the runner restarts at the same address", async () => {
      await first.stop();
      await start({ TR_PORT: new URL(first.baseURL).port });
      await page.reload();
      await expect(
        shell.username,
        "she did not have to sign in again",
      ).toHaveText("dana");
      await expect(shell.screen).toBeVisible();
    });
  });
});
