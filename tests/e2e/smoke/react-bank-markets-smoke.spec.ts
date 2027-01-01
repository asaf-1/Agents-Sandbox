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
import { MarketsPage } from "../../../framework/pom/exchange/MarketsPage";

// The smoke test of the Markets screen (/app/markets): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-markets-sanity.spec.ts.

test("the Markets screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a visitor: the heading 'Markets', the menu, and 7 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const marketsPage = new MarketsPage(page);

  // From here on, every error the browser sees is a problem;
  // a visitor's "who am I" answers 401, and that is right.
  const watched = watchBrowser(page, baseURL!, [
    { method: "GET", path: "/api/bank/me", status: 401 },
  ]);

  await test.step("open the screen: its heading and the menu", async () => {
    await marketsPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Markets",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(marketsPage.list, "the coins").toBeVisible();
    await expect(
      marketsPage.updated,
      "when the prices were read",
    ).toBeVisible();
    await expect(marketsPage.row("BTC"), "Bitcoin").toBeVisible();
    await expect(marketsPage.price("BTC"), "Bitcoin's price").toBeVisible();
    await expect(marketsPage.change("BTC"), "Bitcoin's change").toBeVisible();
    await expect(marketsPage.row("ETH"), "Ether").toBeVisible();
    await expect(
      appShell.marketTicker,
      "the prices on the top bar",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
