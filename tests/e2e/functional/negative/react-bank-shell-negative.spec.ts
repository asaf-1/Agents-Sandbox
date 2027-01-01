// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
import { LoginPage } from "../../../../framework/pom/auth/LoginPage";

// The refusals of react-bank-shell.spec.ts: one type of test per file.
// Sandbox Bank, phase 1: the shared shell around every React page
// (sidebar, home hub, account menu), the gear shop and the About page. The
// "Practice site" strip that sat above the top bar, and its test, were
// removed on 2026-11-20 at Asaf's word.
// Safe in the fully parallel suite: nothing here changes shared data, and the
// login test's session cookie lives only in its own browser context.

test.describe("Sandbox Bank shell (/app)", () => {
  // The locked demo account's log-in is refused with a message.
  test("a locked account cannot log in", async ({ page }) => {
    expected("'This account is locked.'");
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.emailInput.fill("lee@sandboxbank.test");
    await loginPage.passwordInput.fill("demo1234");
    await loginPage.submitButton.click();
    await expect(loginPage.error).toHaveText("This account is locked.");
  });
});
