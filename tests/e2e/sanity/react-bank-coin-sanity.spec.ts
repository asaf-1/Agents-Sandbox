// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import {
  signUpCustomer,
  moneyAccounts,
  buy,
} from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { CoinPage } from "../../../framework/pom/exchange/CoinPage";
import { MarketsPage } from "../../../framework/pom/exchange/MarketsPage";
import { OrdersPanel } from "../../../framework/pom/exchange/OrdersPanel";

// The sanity test of the Coin screen (/app/markets/BTC): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-coin-smoke.spec.ts.

test("the Coin screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: all four ranges, Buy and Sell, the three drop-downs, Get a price, Confirm and the way back each do their part",
  );
  const coinPage = new CoinPage(page);
  const marketsPage = new MarketsPage(page);
  const ordersPanel = new OrdersPanel(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Coin Screen");
  const [, savings] = (await moneyAccounts(page.request)).accounts;

  await coinPage.goto("BTC");

  await test.step("each range button redraws the chart", async () => {
    for (const range of ["1h", "7d", "30d", "24h"]) {
      await coinPage.coinRangeButton(range).click();
      await expect(
        coinPage.coinRangeButton(range),
        `${range} is chosen`,
      ).toHaveAttribute("aria-pressed", "true");
      await expect(coinPage.coinChart, "the chart is drawn").toBeVisible();
    }
  });

  await test.step("Buy and Sell switch the panel", async () => {
    await coinPage.sideButton("sell").click();
    await expect(coinPage.holding, "Sell says how much is held").toHaveText(
      "You hold 0 BTC",
    );
    await coinPage.sideButton("buy").click();
    await expect(coinPage.holding, "Buy has no such line").toHaveCount(0);
  });

  await test.step("the account drop-down, Get a price and Confirm", async () => {
    await coinPage.accountSelect.selectOption(savings.id);
    await expect(coinPage.accountSelect, "Savings is picked").toHaveValue(
      savings.id,
    );
    await coinPage.amountInput.fill("100");
    await coinPage.quoteButton.click();
    await expect(
      coinPage.quoteTotal,
      "the price is for that amount",
    ).toHaveText("$100.00");
    await coinPage.confirmButton.click();
    await expect(coinPage.done, "the coin is bought").toContainText("Bought");
  });

  await test.step("the order's and the alert's drop-downs change", async () => {
    await ordersPanel.orderSideSelect.selectOption("sell");
    await expect(ordersPanel.orderSideSelect, "Sell is picked").toHaveValue(
      "sell",
    );
    await ordersPanel.alertDirectionSelect.selectOption("below");
    await expect(
      ordersPanel.alertDirectionSelect,
      "Below is picked",
    ).toHaveValue("below");
  });

  await test.step("the way back opens Markets", async () => {
    await coinPage.coinBackLink.click();
    await expect(marketsPage.list, "the coins").toBeVisible();
  });
});
