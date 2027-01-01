// The back-office sign-in on /app/account (moved there from the original demo
// site's /login page on 2026-11-20): the demo staff sign in and out, a wrong
// password and the inactive account are refused under the form. Each test has
// its own browser context, so its session is its own.

/** Playwright's test tools, with the [RESULT] block printed after every test. */
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A run key of the test's own, so no two tests (or copies of one) share one.
import { uniqueRunKey } from "../../../../framework/helpers/bank";
// The page object of the screen used here, shared with the other tests.
import { AccountPage } from "../../../../framework/pom/you/AccountPage";

test.describe("Back-office sign-in", () => {
  // A wrong password, and Carol's inactive account, are refused with the
  // server's own words under the form.
  test("a wrong password and the inactive account are refused under the form", async ({
    page,
  }) => {
    const runKey = uniqueRunKey("backoffice-refused");
    expected(
      "'Invalid email or password.' for a wrong password; 'This account is inactive.' for carol@demo.local; still a guest",
    );
    const accountPage = new AccountPage(page);
    await page.goto(`/app/account?runKey=${runKey}`);

    await test.step("a wrong password", async () => {
      await accountPage.emailInput.fill("bob@demo.local");
      await accountPage.passwordInput.fill("not-the-password");
      await accountPage.submitButton.click();
      await expect(accountPage.signInError, "refused").toHaveText(
        "Invalid email or password.",
      );
    });

    await test.step("the inactive account", async () => {
      await accountPage.emailInput.fill("carol@demo.local");
      await accountPage.passwordInput.fill("demo1234");
      await accountPage.submitButton.click();
      await expect(accountPage.signInError, "refused").toHaveText(
        "This account is inactive.",
      );
      await expect(accountPage.guest, "still a guest").toBeVisible();
      fact("refused", "wrong password, inactive account");
    });
  });
});
