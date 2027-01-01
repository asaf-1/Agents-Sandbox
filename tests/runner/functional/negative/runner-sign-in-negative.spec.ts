// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The administrator, a signed-out start and the plain user's saved session.
import {
  ADMIN,
  SIGNED_OUT,
  USER_STATE,
} from "../../../../framework/helpers/runner";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../../framework/runner/pom/shell/RunnerShell";
import { SignInPage } from "../../../../framework/runner/pom/SignInPage";

// What the front door refuses: a wrong password, and the one thing a plain user
// must not see. Signing in and out: runner-sign-in.spec.ts.

test.describe("Signing in with a wrong password", () => {
  // These tests start signed out.
  test.use({ storageState: SIGNED_OUT });

  // A wrong password shows an error and keeps the runner closed.
  test("refuses a wrong password in plain words", async ({ page }) => {
    expected(
      "the sign-in screen titled 'Run the tests, without GitHub'; a wrong password shows an error and no runner",
    );
    const shell = new RunnerShell(page);
    const signInPage = new SignInPage(page);

    await page.goto("/");
    await expect(signInPage.root).toBeVisible();
    await expect(signInPage.heading).toHaveText(
      "Run the tests, without GitHub",
    );

    // The admin's name with the wrong password.
    await signInPage.signIn(ADMIN.username, "not-the-password");

    await expect(signInPage.error).not.toBeEmpty();
    await expect(shell.screen).toBeHidden();
  });
});

test.describe("A plain user", () => {
  // These tests start as the plain user.
  test.use({ storageState: USER_STATE });

  // A plain user has the Run tab but no Users tab.
  test("has no Users tab at all", async ({ page }) => {
    expected("role user, a Run tab, no Users tab");
    const shell = new RunnerShell(page);

    await page.goto("/");
    await expect(shell.screen).toBeVisible();
    await expect(shell.role).toHaveText("user");
    await expect(shell.tab("run")).toBeVisible();
    await expect(shell.tab("users")).toHaveCount(0);
  });
});
