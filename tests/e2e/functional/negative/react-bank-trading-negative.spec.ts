// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
import { CoinPage } from "../../../../framework/pom/exchange/CoinPage";

// The refusals of react-bank-trading.spec.ts: one type of test per file.
// Buying and selling in the browser, and the portfolio that follows (phase 3b).
//
// The trade panel is deliberately two steps: ask for a price, then confirm it.
// That gap is where a moving market bites, so the tests walk both steps rather
// than posting straight to the API.

test.describe("Sandbox Bank trading (/app/markets, /app/portfolio)", () => {
  // Signed out, the trade panel asks to sign in and has no amount field.
  test("a visitor who is not signed in is asked to log in", async ({
    page,
  }) => {
    expected("the trade panel with a sign-in prompt and no amount field");
    const coinPage = new CoinPage(page);
    await coinPage.goto("BTC");
    await expect(coinPage.panel).toBeVisible();
    await expect(coinPage.signInLink).toBeVisible();
    await expect(coinPage.amountInput).toHaveCount(0);
  });
});
