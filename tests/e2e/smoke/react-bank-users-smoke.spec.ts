// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, signIn, DEMO } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AdminUsersPage } from "../../../framework/pom/back-office/AdminUsersPage";
import { AppShell } from "../../../framework/pom/shell/AppShell";

// The smoke test of the Bank users screen (/app/admin/users): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-users-sanity.spec.ts.

test("the Bank users screen renders with every part in its place", async ({
  page,
  baseURL,
  request,
}) => {
  expected(
    "the demo Admin: the heading 'Bank users', the menu, and 3 parts of the screen visible; no error in the page, the console or the network",
  );
  const adminUsersPage = new AdminUsersPage(page);
  const appShell = new AppShell(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(request, "Listed Customer");
  await signIn(page.request, DEMO.admin);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await adminUsersPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Bank users",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(adminUsersPage.searchInput, "the search box").toBeVisible();
    await expect(adminUsersPage.usersTable, "the users").toBeVisible();
    await expect(
      adminUsersPage.allRows.first(),
      "the first user",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
