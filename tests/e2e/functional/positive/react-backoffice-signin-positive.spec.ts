// The back-office sign-in on /app/account (moved there from the original demo
// site's /login page on 2026-11-20): the demo staff sign in and out, a wrong
// password and the inactive account are refused under the form. Each test has
// its own browser context, so its session is its own.

/** Playwright's test tools, with the [RESULT] block printed after every test. */
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A run key of the test's own, so no two tests (or copies of one) share one.
import { uniqueRunKey } from "../../../../framework/helpers/bank";
// The page object of the screen used here, shared with the other tests.
import { AccountPage } from "../../../../framework/pom/you/AccountPage";

// The positive side of react-backoffice-signin.spec.ts: one type of test per file.

test.describe("Back-office sign-in", () => {
  // Alice signs in with the form, the page says who she is, and Sign out
  // makes her a guest again.
  test("a demo staff member signs in with the form and signs out again", async ({
    page,
  }) => {
    const runKey = uniqueRunKey("backoffice-signin");
    expected(
      "a guest with the form and the three demo staff; 'Signed in as Alice Northwind (Admin)' after signing in; a guest again after Sign out",
    );
    const accountPage = new AccountPage(page);
    await page.goto(`/app/account?runKey=${runKey}`);

    await test.step("a guest sees the form and the demo staff", async () => {
      await expect(accountPage.guest, "a guest").toHaveText(
        "You are not signed in.",
      );
      const staff = accountPage.demoAccounts;
      for (const email of [
        "alice@demo.local",
        "bob@demo.local",
        "carol@demo.local",
      ]) {
        await expect(staff, `${email} is listed`).toContainText(email);
      }
      await expect(staff, "with the shared password").toContainText("demo1234");
    });

    await test.step("Alice signs in", async () => {
      await accountPage.emailInput.fill("alice@demo.local");
      await accountPage.passwordInput.fill("demo1234");
      await accountPage.submitButton.click();
      await expect(accountPage.signedInAs, "who is signed in").toHaveText(
        "Signed in as Alice Northwind (Admin)",
      );
      await expect(accountPage.signInForm, "the form is gone").toBeHidden();
    });

    await test.step("Sign out makes her a guest again", async () => {
      await accountPage.signoutButton.click();
      await expect(accountPage.guest, "a guest again").toBeVisible();
      await expect(
        accountPage.signInForm,
        "and the form is back",
      ).toBeVisible();
    });
  });
});
