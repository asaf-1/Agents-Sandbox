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

// The positive side of react-account.spec.ts: one type of test per file.

/** The React Account page: who is signed in, and what happens when the session is gone. */
test.describe("React Account (auth/session)", () => {
  // With nothing armed, the page shows the signed-out state.
  test("shows the anonymous state by default", async ({ page }) => {
    const runKey = uniqueRunKey("account-anon");
    expected("the account-anon panel is visible");
    const accountPage = new AccountPage(page);
    await page.goto(`/app/account?runKey=${runKey}`);
    await expect(accountPage.guest).toBeVisible();
  });
});
