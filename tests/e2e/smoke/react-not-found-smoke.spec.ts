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
import { NotFoundPage } from "../../../framework/pom/home/NotFoundPage";

// The smoke test of the Page not found screen (/app/no-such-page): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-not-found-sanity.spec.ts.

test("the Page not found screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a visitor: the heading 'Page not found', the menu, and 4 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const notFoundPage = new NotFoundPage(page);

  // From here on, every error the browser sees is a problem;
  // a visitor's "who am I" answers 401, and that is right.
  const watched = watchBrowser(page, baseURL!, [
    { method: "GET", path: "/api/bank/me", status: 401 },
  ]);

  await test.step("open the screen: its heading and the menu", async () => {
    await page.goto("/app/no-such-page");
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Page not found",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(
      notFoundPage.path,
      "the address that was asked for",
    ).toBeVisible();
    await expect(notFoundPage.homeLink, "the way to Home").toBeVisible();
    await expect(notFoundPage.bankLink, "the way to Bank").toBeVisible();
    await expect(
      notFoundPage.practiceLink,
      "the way to the Practice guide",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
