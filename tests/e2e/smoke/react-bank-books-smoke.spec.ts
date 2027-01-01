// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signIn, DEMO } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { BooksPage } from "../../../framework/pom/back-office/BooksPage";

// The smoke test of the Books screen (/app/admin/books): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-books-sanity.spec.ts.

test("the Books screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "the demo Admin: the heading 'Books', the menu, and 6 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const booksPage = new BooksPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signIn(page.request, DEMO.admin);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await booksPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText("Books");
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(booksPage.summary, "the summary").toBeVisible();
    await expect(booksPage.verdict, "the verdict").toBeVisible();
    await expect(booksPage.balances, "the balances").toBeVisible();
    await expect(booksPage.lines, "the history lines").toBeVisible();
    await expect(booksPage.difference, "the difference").toBeVisible();
    await expect(booksPage.recheckButton, "Check again").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
