// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { CoinPage } from "../../../../framework/pom/exchange/CoinPage";
import { HomePage } from "../../../../framework/pom/home/HomePage";
import { MarketsPage } from "../../../../framework/pom/exchange/MarketsPage";

// The crypto exchange's pages (phase 3a): /app/markets and /app/markets/:symbol.
//
// Prices move while the page is open and differ per visitor, so nothing here
// asserts an exact number. The tests check the shape: every coin is listed, a
// price is formatted as money, a row leads to its coin, the chart is drawn, and
// the range buttons really change the window.

// Every coin, in the market's order.
const SYMBOLS = ["BTC", "ETH", "SOL", "ADA", "AVAX", "LINK", "DOT", "PLAY"];
// Money as the page prints it, like $67,420.12.
const MONEY = /^\$[\d,]+\.\d{2,6}$/;
// A change as the page prints it, like +1.23% (the minus is a real minus sign).
const PERCENT = /^[+−]?\d+\.\d{2}%$/;

test.describe("Sandbox Bank markets", () => {
  // The market lists all eight coins, each with a price, a change and a sparkline.
  test("lists every coin with a price, a change and a sparkline", async ({
    page,
  }) => {
    expected(
      "heading Markets; 8 rows, each with a money price and a percent change; 8 sparklines",
    );
    const appShell = new AppShell(page);
    const marketsPage = new MarketsPage(page);
    await marketsPage.goto();
    await expect(appShell.heading).toHaveText("Markets");

    // One row per coin.
    const rows = marketsPage.coins;
    await expect(rows).toHaveCount(SYMBOLS.length);

    // Each row's price and change are formatted.
    for (const symbol of SYMBOLS) {
      await expect(marketsPage.row(symbol)).toBeVisible();
      await expect(marketsPage.price(symbol)).toHaveText(MONEY);
      await expect(marketsPage.change(symbol)).toHaveText(PERCENT);
    }

    // One sparkline per row, drawn inline rather than by a chart library.
    // Scoped to .sparkline: each row also carries the coin's own icon, which
    // is an svg too.
    await expect(marketsPage.sparklines).toHaveCount(SYMBOLS.length);
  });

  // The market needs no sign-in.
  test("the market is open to a visitor who has not signed in", async ({
    page,
  }) => {
    expected("the market list and a money price for BTC, signed out");
    const marketsPage = new MarketsPage(page);
    await marketsPage.goto();
    await expect(marketsPage.list).toBeVisible();
    // No sign-in wall, and nothing claims the visitor is signed in.
    await expect(marketsPage.price("BTC")).toHaveText(MONEY);
  });

  // The ticker across the top shows the same BTC price as the list.
  test("the top-bar ticker shows the same prices as the list", async ({
    page,
  }) => {
    expected("the ticker contains the list's BTC price");
    const appShell = new AppShell(page);
    const marketsPage = new MarketsPage(page);
    await marketsPage.goto();
    await expect(appShell.marketTicker).toBeVisible();

    // One query feeds both, so the strip and the row can never disagree.
    const rowPrice = await marketsPage.price("BTC").textContent();
    fact("btc", rowPrice);
    await expect(appShell.marketTicker).toContainText(rowPrice ?? "");
  });

  // A row opens its coin's page, and Back returns to the market.
  test("a row opens that coin's page, and back returns to the market", async ({
    page,
  }) => {
    expected(
      "/app/markets/ETH with 'Ethereum (ETH)', a price and a chart; Back returns to /app/markets",
    );
    const appShell = new AppShell(page);
    const coinPage = new CoinPage(page);
    const marketsPage = new MarketsPage(page);
    await marketsPage.goto();
    await marketsPage.link("ETH").click();

    // Ethereum's page.
    await expect(page).toHaveURL(/\/app\/markets\/ETH$/);
    await expect(appShell.heading).toHaveText("Ethereum (ETH)");
    await expect(coinPage.coinPrice).toHaveText(MONEY);
    await expect(coinPage.coinChart).toBeVisible();

    // Back to the list.
    await coinPage.coinBackLink.click();
    await expect(page).toHaveURL(/\/app\/markets$/);
    await expect(appShell.heading).toHaveText("Markets");
  });

  // Bitcoin's page has a 24-hour chart with its high and low.
  test("the coin page draws a chart with a high and a low", async ({
    page,
  }) => {
    expected(
      "'Bitcoin (BTC)'; the chart labelled for 24 hours; money high and low; the change mentions 24 hours",
    );
    const appShell = new AppShell(page);
    const coinPage = new CoinPage(page);
    await coinPage.goto("BTC");
    await expect(appShell.heading).toHaveText("Bitcoin (BTC)");

    await expect(coinPage.coinChart).toHaveAttribute(
      "aria-label",
      /Bitcoin price over 24 hours/,
    );
    await expect(coinPage.coinHigh).toHaveText(MONEY);
    await expect(coinPage.coinLow).toHaveText(MONEY);
    await expect(coinPage.coinChange).toContainText("24 hours");
  });

  // The 30-day button really changes the chart: pressed state, label and high all move.
  test("the range buttons change the window and are not dead controls", async ({
    page,
  }) => {
    expected(
      "24h pressed first; after 30d: 30d pressed, 24h not, the change and chart say 30 days, the high differs from the day's",
    );
    const coinPage = new CoinPage(page);
    await coinPage.goto("BTC");

    // 24 hours to begin with; remember the day's high.
    await expect(coinPage.coinRangeButton("24h")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    const dayHigh = await coinPage.coinHigh.textContent();
    fact("day high", dayHigh);

    // Switch to 30 days.
    await coinPage.coinRangeButton("30d").click();

    await expect(coinPage.coinRangeButton("30d")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(coinPage.coinRangeButton("24h")).toHaveAttribute(
      "aria-pressed",
      "false",
    );
    await expect(coinPage.coinChange).toContainText("30 days");
    await expect(coinPage.coinChart).toHaveAttribute(
      "aria-label",
      /over 30 days/,
    );
    // A month reaches past a day, so its high cannot be the day's high.
    await expect(coinPage.coinHigh).not.toHaveText(dayHigh ?? "");
  });

  // The exchange is linked from the home hub and from the sidebar.
  test("the exchange is reachable from the sidebar and the home hub", async ({
    page,
  }) => {
    expected(
      "the crypto card is not 'Soon'; its link opens /app/markets; the sidebar link shows Markets",
    );
    const appShell = new AppShell(page);
    const homePage = new HomePage(page);
    await page.goto("/app");
    // Phase 3a replaced the "Soon" placeholder with the real thing.
    await expect(homePage.cardCrypto).not.toContainText("Soon");

    await homePage.marketsLink.click();
    await expect(page).toHaveURL(/\/app\/markets$/);

    await appShell.marketsLink.click();
    await expect(appShell.heading).toHaveText("Markets");
  });
});
