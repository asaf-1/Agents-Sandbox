// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, buyCoin } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { PortfolioPage } from "../../../framework/pom/exchange/PortfolioPage";

// The smoke test of the Portfolio screen (/app/portfolio): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-portfolio-sanity.spec.ts.

test("the Portfolio screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Portfolio', the menu, and 9 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const portfolioPage = new PortfolioPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Portfolio Screen");
  await buyCoin(page.request);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await portfolioPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Portfolio",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(portfolioPage.totals, "the totals").toBeVisible();
    await expect(portfolioPage.value, "what it is worth").toBeVisible();
    await expect(portfolioPage.cost, "what was paid").toBeVisible();
    await expect(portfolioPage.unrealised, "the gain so far").toBeVisible();
    await expect(portfolioPage.realised, "the gain taken").toBeVisible();
    await expect(portfolioPage.list, "the coins held").toBeVisible();
    await expect(portfolioPage.position("BTC"), "Bitcoin").toBeVisible();
    await expect(
      portfolioPage.positionValue("BTC"),
      "Bitcoin's value",
    ).toBeVisible();
    await expect(portfolioPage.tradesTable, "the trades").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
