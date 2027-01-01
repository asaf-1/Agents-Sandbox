// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
import { CoinPage } from "../../../../framework/pom/exchange/CoinPage";

// The refusals of react-bank-market.spec.ts: one type of test per file.
// The crypto exchange's pages (phase 3a): /app/markets and /app/markets/:symbol.
//
// Prices move while the page is open and differ per visitor, so nothing here
// asserts an exact number. The tests check the shape: every coin is listed, a
// price is formatted as money, a row leads to its coin, the chart is drawn, and
// the range buttons really change the window.

test.describe("Sandbox Bank markets", () => {
  // An unknown coin shows a message instead of an error page.
  test("an unknown coin says so instead of breaking", async ({ page }) => {
    expected("'No such coin.'");
    const coinPage = new CoinPage(page);
    await coinPage.goto("NOPE");
    await expect(coinPage.coinError).toBeVisible();
    await expect(coinPage.coinError).toHaveText("No such coin.");
  });
});
