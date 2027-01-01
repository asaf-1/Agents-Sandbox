/** Playwright's test tools, with the [RESULT] block printed after every test. */
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A run key of the test's own, so no two tests (or copies of one) share one.
import { uniqueRunKey } from "../../../../framework/helpers/bank";
// The page object of the screen used here, shared with the other tests.
import { UsersPage } from "../../../../framework/pom/back-office/UsersPage";

// The positive side of react-users.spec.ts: one type of test per file.

/** The React Users page: search, creating a user, and three planted bugs. */
test.describe("React Users (search, create, drift)", () => {
  // A search with no match shows the empty state.
  test("client-side search filters the list by name", async ({ page }) => {
    const runKey = uniqueRunKey("users-search");
    expected("searching 'zzz-no-such-user' shows users-no-results");
    const usersPage = new UsersPage(page);
    await page.goto(`/app/users?runKey=${runKey}`);
    await expect(usersPage.table).toBeVisible();
    await usersPage.search.fill("zzz-no-such-user");
    await expect(usersPage.noResults).toBeVisible();
  });
});
