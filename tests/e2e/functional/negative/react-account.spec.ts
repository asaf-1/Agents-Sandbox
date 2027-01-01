/** Playwright's test tools, with the [RESULT] block printed after every test. */
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A run key of the test's own, so no two tests (or copies of one) share one.
import { uniqueRunKey } from "../../../../framework/helpers/bank";
/** Arms a planted bug for one runKey. */
import { armFlags } from "../../../../framework/helpers/flags";
// The page object of the screen used here, shared with the other tests.
import { AccountPage } from "../../../../framework/pom/you/AccountPage";

/** The React Account page: who is signed in, and what happens when the session is gone. */
test.describe("React Account (auth/session)", () => {
  // With authRequired armed, the API answers 401 and the page says the session expired.
  test("REPORT: authRequired surfaces the 401 session-expired state", async ({
    page,
    request,
  }) => {
    const runKey = uniqueRunKey("account-401");
    expected("with authRequired armed: the account-expired panel is visible");
    const accountPage = new AccountPage(page);
    await armFlags(request, runKey, { authRequired: true });
    await page.goto(`/app/account?runKey=${runKey}`);
    await expect(accountPage.expired).toBeVisible();
  });
});
