// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The administrator and a signed-out start.
import { ADMIN, SIGNED_OUT } from "../../../../framework/helpers/runner";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../../framework/runner/pom/shell/RunnerShell";
import { SignInPage } from "../../../../framework/runner/pom/SignInPage";

// The front door: sign in, see where runs go, sign out. What it refuses:
// runner-sign-in-negative.spec.ts.

test.describe("Signing in", () => {
  // These tests start signed out.
  test.use({ storageState: SIGNED_OUT });

  // The admin signs in, sees the target repository and that it is a stub,
  // has the Users tab, and signs out.
  test("signs in, says the pipeline is a stub, and signs out", async ({
    page,
  }) => {
    expected(
      "runner-admin, role admin, repo asaf-1/Agents-Sandbox marked Stub, a Users tab; signed out with 'Signed out.'",
    );
    const shell = new RunnerShell(page);
    const signInPage = new SignInPage(page);

    // Sign in as the admin.
    await page.goto("/");
    await signInPage.signIn(ADMIN.username, ADMIN.password);

    // Who is signed in, and where runs go.
    await expect(shell.screen).toBeVisible();
    await expect(shell.username).toHaveText(ADMIN.username);
    await expect(shell.role).toHaveText("admin");
    await expect(shell.repo).toHaveText("asaf-1/Agents-Sandbox");
    // A pretend pipeline says so where the target is named.
    await expect(shell.stubFlag).toBeVisible();
    await expect(shell.stubFlag).toContainText("Stub");
    await expect(shell.tab("users")).toBeVisible();

    // Sign out.
    await shell.signOutButton.click();
    await expect(signInPage.root).toBeVisible();
    await expect(signInPage.note).toHaveText("Signed out.");
  });
});
