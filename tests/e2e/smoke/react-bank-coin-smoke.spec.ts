// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, buy } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { CoinPage } from "../../../framework/pom/exchange/CoinPage";
import { OrdersPanel } from "../../../framework/pom/exchange/OrdersPanel";

// The smoke test of the Coin screen (/app/markets/BTC): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-coin-sanity.spec.ts.

test("the Coin screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Bitcoin (BTC)', the menu, and 15 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const coinPage = new CoinPage(page);
  const ordersPanel = new OrdersPanel(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Coin Screen");

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await coinPage.goto("BTC");
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Bitcoin (BTC)",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(coinPage.coinPrice, "the price").toBeVisible();
    await expect(coinPage.coinChange, "the change").toBeVisible();
    await expect(coinPage.coinRanges, "the chart's ranges").toBeVisible();
    await expect(coinPage.coinChart, "the chart").toBeVisible();
    await expect(coinPage.coinHigh, "the high").toBeVisible();
    await expect(coinPage.coinLow, "the low").toBeVisible();
    await expect(coinPage.coinBackLink, "the way back").toBeVisible();
    await expect(coinPage.panel, "the trade panel").toBeVisible();
    await expect(coinPage.sideButton("buy"), "Buy").toBeVisible();
    await expect(coinPage.sideButton("sell"), "Sell").toBeVisible();
    await expect(coinPage.amountInput, "the amount").toBeVisible();
    await expect(coinPage.accountSelect, "the account").toBeVisible();
    await expect(coinPage.quoteButton, "Get a price").toBeVisible();
    await expect(ordersPanel.orderForm, "the order form").toBeVisible();
    await expect(ordersPanel.alertForm, "the price alert form").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
