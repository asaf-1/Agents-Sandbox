// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: accounts, sign up, and money the way the pages print it.
import {
  moneyAccounts,
  signUpCustomer,
  usd,
} from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { CoinPage } from "../../../../framework/pom/exchange/CoinPage";
import { MarketsPage } from "../../../../framework/pom/exchange/MarketsPage";
import { NotificationsPage } from "../../../../framework/pom/you/NotificationsPage";
import { PortfolioPage } from "../../../../framework/pom/exchange/PortfolioPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// Buying and selling in the browser, and the portfolio that follows (phase 3b).
//
// The trade panel is deliberately two steps: ask for a price, then confirm it.
// That gap is where a moving market bites, so the tests walk both steps rather
// than posting straight to the API.

// Buys a coin through the trade panel: amount, price it, confirm, done.
async function buy(
  page: import("@playwright/test").Page,
  symbol: string,
  amount: string,
) {
  const coinPage = new CoinPage(page);
  fact("bought", `$${amount} of ${symbol}`);
  await coinPage.goto(symbol);
  await expect(coinPage.panel).toBeVisible();
  await coinPage.amountInput.fill(amount);
  await coinPage.quoteButton.click();
  await expect(coinPage.quoteBox).toBeVisible();
  await coinPage.confirmButton.click();
  await expect(coinPage.done).toBeVisible();
}

test.describe("Sandbox Bank trading (/app/markets, /app/portfolio)", () => {
  // The panel lists the customer's own account and balance, and needs an
  // amount before it can price anything.
  test("the panel offers your own bank accounts with their balances", async ({
    page,
  }) => {
    expected(
      "the account picker shows Checking's number and balance; the price button is disabled",
    );
    const coinPage = new CoinPage(page);
    await signUpCustomer(page.request, "Panel Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.number);

    await coinPage.goto("BTC");
    await expect(coinPage.accountSelect).toContainText(checking.number);
    await expect(coinPage.accountSelect).toContainText(
      usd(checking.balanceCents),
    );
    // Nothing can be priced until an amount is entered.
    await expect(coinPage.quoteButton).toBeDisabled();
  });

  // A $500 buy shows its price and a countdown, then takes $500 out of Checking.
  test("buy: price it, confirm it, and the money leaves the bank account", async ({
    page,
  }) => {
    expected(
      "the quote box: total $500.00, a $ price, an amount in BTC, a countdown in seconds; 'Bought'; Checking -50000",
    );
    const coinPage = new CoinPage(page);
    // A new customer on Bitcoin's page.
    await signUpCustomer(page.request, "Browser Buyer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.id);
    fact("balance", checking.balanceCents);

    // Price a $500 buy.
    await coinPage.goto("BTC");
    await coinPage.amountInput.fill("500");
    await coinPage.quoteButton.click();

    // The quote box.
    const box = coinPage.quoteBox;
    await expect(box).toBeVisible();
    await expect(coinPage.quoteTotal).toHaveText("$500.00");
    await expect(coinPage.quotePrice).toHaveText(/^\$[\d,]+/);
    await expect(coinPage.quoteAmount).toContainText("BTC");
    await expect(coinPage.countdown).toContainText("second");

    // Confirm it.
    await coinPage.confirmButton.click();
    await expect(coinPage.done).toContainText("Bought");

    // The real account really moved.
    const after = (await moneyAccounts(page.request)).accounts[0];
    expect(after.balanceCents).toBe(checking.balanceCents - 50_000);
  });

  // After a buy, the Portfolio page shows the cost, the value, the position
  // and the trade, and the position links to its coin.
  test("the portfolio shows the holding, the totals and the trade", async ({
    page,
  }) => {
    expected(
      "heading Portfolio; cost $400.00; a $ value; an ETH position with a $ value; 'Bought' and ETH in the trades; the position opens /app/markets/ETH",
    );
    const appShell = new AppShell(page);
    const portfolioPage = new PortfolioPage(page);
    // A new customer buys $400 of ETH.
    await signUpCustomer(page.request, "Portfolio Customer");
    await buy(page, "ETH", "400");

    await portfolioPage.goto();
    await expect(appShell.heading).toHaveText("Portfolio");
    await expect(portfolioPage.cost).toHaveText("$400.00");
    await expect(portfolioPage.value).toHaveText(/^\$[\d,]+/);
    await expect(portfolioPage.position("ETH")).toBeVisible();
    await expect(portfolioPage.positionValue("ETH")).toHaveText(/^\$[\d,]+/);
    await expect(portfolioPage.tradesTable).toContainText("Bought");
    await expect(portfolioPage.tradesTable).toContainText("ETH");

    // A position links back to the coin it is.
    await portfolioPage.positionLink("ETH").click();
    await expect(page).toHaveURL(/\/app\/markets\/ETH$/);
  });

  // With nothing bought, the Portfolio page says so.
  test("an empty portfolio says so instead of showing nothing", async ({
    page,
  }) => {
    expected("the empty portfolio and empty trades messages; value $0.00");
    const portfolioPage = new PortfolioPage(page);
    await signUpCustomer(page.request, "Empty Customer");
    await portfolioPage.goto();
    await expect(portfolioPage.empty).toBeVisible();
    await expect(portfolioPage.tradesEmpty).toBeVisible();
    await expect(portfolioPage.value).toHaveText("$0.00");
  });

  // Selling half of a holding through the panel pays some of the money back.
  test("sell: the panel knows what you hold and pays the money back", async ({
    page,
  }) => {
    expected(
      "the sell side shows the SOL holding; selling half says 'Sold'; Checking ends between start - 30000 and start",
    );
    const bankApi = new BankApi(page.request);
    const coinPage = new CoinPage(page);
    // A new customer buys $300 of SOL.
    await signUpCustomer(page.request, "Browser Seller");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.id);
    fact("balance", checking.balanceCents);
    await buy(page, "SOL", "300");

    // Switch the panel to Sell: it knows the holding.
    await coinPage.goto("SOL");
    await coinPage.sideButton("sell").click();
    await expect(coinPage.holding).toContainText("SOL");

    // Half of what is held, to 8 decimals.
    const held = (await (await bankApi.exchange.getPortfolio()).json()) as {
      positions: { quantity: string }[];
    };
    const half = (Number(held.positions[0].quantity) / 2).toFixed(8);
    fact("selling", half);

    // Price and confirm the sale.
    await coinPage.amountInput.fill(half);
    await coinPage.quoteButton.click();
    await expect(coinPage.quoteBox).toBeVisible();
    await coinPage.confirmButton.click();
    await expect(coinPage.done).toContainText("Sold");

    // Money came back, so the account is no longer down the full $300.
    const after = (await moneyAccounts(page.request)).accounts[0];
    expect(after.balanceCents).toBeGreaterThan(checking.balanceCents - 30_000);
    expect(after.balanceCents).toBeLessThan(checking.balanceCents);
  });

  // A buy shows in the bank's activity and as a notification.
  test("the buy also lands in the bank's history and the bell", async ({
    page,
  }) => {
    expected("'Bought BTC' in the bank activity; BTC in the notifications");
    const bankPage = new BankPage(page);
    const notificationsPage = new NotificationsPage(page);
    await signUpCustomer(page.request, "Joined Up Customer");
    await buy(page, "BTC", "250");

    await bankPage.goto();
    await expect(bankPage.activityTable).toContainText("Bought BTC");

    await notificationsPage.goto();
    await expect(notificationsPage.list).toContainText("BTC");
  });

  // The sidebar's Portfolio link works from the market.
  test("the exchange is reachable from the sidebar", async ({ page }) => {
    expected("the Portfolio link opens a page headed Portfolio");
    const appShell = new AppShell(page);
    const marketsPage = new MarketsPage(page);
    await signUpCustomer(page.request, "Nav Customer");
    await marketsPage.goto();
    await appShell.portfolioLink.click();
    await expect(appShell.heading).toHaveText("Portfolio");
  });
});
