// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { CoinPage } from "../../../framework/pom/exchange/CoinPage";
import { MarketsPage } from "../../../framework/pom/exchange/MarketsPage";

// The sanity test of the Markets screen (/app/markets): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-markets-smoke.spec.ts.

test("the Markets screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a visitor: Bitcoin's and Ether's rows open their screens, and the way back returns to the list",
  );
  const coinPage = new CoinPage(page);
  const marketsPage = new MarketsPage(page);

  await marketsPage.goto();

  await test.step("a coin's row opens its screen, and the way back returns", async () => {
    for (const symbol of ["BTC", "ETH"]) {
      await marketsPage.link(symbol).click();
      await expect(page, `the row opens ${symbol}`).toHaveURL(
        new RegExp(`/app/markets/${symbol}$`),
      );
      await expect(coinPage.coinPrice, "with its price").toBeVisible();
      await coinPage.coinBackLink.click();
      await expect(
        marketsPage.list,
        "the way back returns to Markets",
      ).toBeVisible();
    }
  });
});
