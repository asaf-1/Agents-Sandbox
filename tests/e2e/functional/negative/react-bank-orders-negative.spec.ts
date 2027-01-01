// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, accounts, sign in, sign up.
import { DEMO, signIn } from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { CoinPage } from "../../../../framework/pom/exchange/CoinPage";
import { OrdersPanel } from "../../../../framework/pom/exchange/OrdersPanel";

// The refusals of react-bank-orders.spec.ts: one type of test per file.
// Limit orders and price alerts in the browser (phase A4): the panel on a
// coin's page, the fill showing up as the page polls, and the open-orders
// list on the Portfolio page.

test.describe("Orders and alerts (/app/markets/:symbol)", () => {
  // The demo customer sees the orders panel with a note, but no form.
  test("a demo customer sees the lists but no forms", async ({ page }) => {
    expected("the orders panel and the demo note; no order form");
    const coinPage = new CoinPage(page);
    const ordersPanel = new OrdersPanel(page);
    await signIn(page.request, DEMO.customer);
    await coinPage.goto("BTC");
    await expect(ordersPanel.ordersPanel).toBeVisible();
    await expect(ordersPanel.ordersDemoNote).toBeVisible();
    await expect(ordersPanel.orderForm).toHaveCount(0);
  });
});
