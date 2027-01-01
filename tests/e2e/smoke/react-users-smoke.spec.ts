// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { UsersPage } from "../../../framework/pom/back-office/UsersPage";

// The smoke test of the Users screen (/app/users): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-users-sanity.spec.ts.

test("the Users screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a visitor: the heading 'Users', the menu, and 6 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const usersPage = new UsersPage(page);

  // From here on, every error the browser sees is a problem;
  // a visitor's "who am I" answers 401, and that is right.
  const watched = watchBrowser(page, baseURL!, [
    { method: "GET", path: "/api/bank/me", status: 401 },
  ]);

  await test.step("open the screen: its heading and the menu", async () => {
    await usersPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText("Users");
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(usersPage.search, "the search box").toBeVisible();
    await expect(usersPage.createOpenButton, "New user").toBeVisible();
    await expect(usersPage.asof, "when it was read").toBeVisible();
    await expect(usersPage.table, "the users").toBeVisible();
    await expect(usersPage.row("USR-001"), "the first user").toBeVisible();
    await expect(
      usersPage.actionsButton("USR-001"),
      "the first user's menu",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
