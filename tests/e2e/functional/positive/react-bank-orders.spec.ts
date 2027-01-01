// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, accounts, sign in, sign up.
import {
  moneyAccounts,
  signIn,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { CoinPage } from "../../../../framework/pom/exchange/CoinPage";
import { OrdersPanel } from "../../../../framework/pom/exchange/OrdersPanel";
import { PortfolioPage } from "../../../../framework/pom/exchange/PortfolioPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// Limit orders and price alerts in the browser (phase A4): the panel on a
// coin's page, the fill showing up as the page polls, and the open-orders
// list on the Portfolio page.

// A micro-dollar price as the form takes it, rounded up to whole cents.
function dollars(micros: number, factor: number): string {
  return (Math.ceil((micros * factor) / 10_000) / 100).toFixed(2);
}

// The signed-in customer's price for a coin right now, in micro-dollars.
async function price(request: Parameters<typeof signIn>[0], symbol: string) {
  const bankApi = new BankApi(request);
  return (await (await bankApi.exchange.getCoin(symbol)).json())
    .priceMicros as number;
}

test.describe("Orders and alerts (/app/markets/:symbol)", () => {
  // A buy with a limit above the price fills while the page watches, and the
  // coin then shows on the Portfolio page.
  test("place a buy order the price already meets, and watch it fill", async ({
    page,
  }) => {
    expected(
      "the new order turns Filled 'at $' within 15 s; the portfolio shows BTC and no open orders",
    );
    const coinPage = new CoinPage(page);
    const ordersPanel = new OrdersPanel(page);
    const portfolioPage = new PortfolioPage(page);
    // A new customer on Bitcoin's page, with no orders yet.
    await signUpCustomer(page.request, "Order Customer");
    const btc = await price(page.request, "BTC");
    fact("btc price", btc);

    await coinPage.goto("BTC");
    await expect(ordersPanel.ordersPanel).toBeVisible();
    await expect(ordersPanel.ordersEmpty).toBeVisible();

    // A $250 buy with a limit 2% above the price.
    await ordersPanel.orderSideSelect.selectOption("buy");
    await ordersPanel.orderAmountInput.fill("250.00");
    await ordersPanel.orderLimitInput.fill(dollars(btc, 1.02));
    await ordersPanel.orderPlaceButton.click();

    // Its row appears; read its id from the row's test id.
    const row = ordersPanel.allOrderRows.first();
    await expect(row).toBeVisible();
    const id = (await row.getAttribute("data-testid"))!.replace(
      "order-row-",
      "",
    );
    fact("orderId", id);
    // The panel polls; each poll is a request, and the sweep fills on one.
    await expect(ordersPanel.orderStatus(id)).toHaveText("Filled", {
      timeout: 15_000,
    });
    await expect(row).toContainText("at $");

    // The Portfolio page holds the BTC and has no open orders.
    await portfolioPage.goto();
    await expect(portfolioPage.position("BTC")).toBeVisible();
    await expect(ordersPanel.portfolioOrdersEmpty).toBeVisible();
  });

  // An alert the price already meets fires on the page; an order far below
  // the price waits on the Portfolio page and can be cancelled there.
  test("a price alert fires on the page and an out-of-reach order is cancelled from the portfolio", async ({
    page,
  }) => {
    expected(
      "the new alert turns Fired within 15 s; the half-price order shows on the portfolio and is cancelled, leaving none open",
    );
    const bankApi = new BankApi(page.request);
    const coinPage = new CoinPage(page);
    const ordersPanel = new OrdersPanel(page);
    const portfolioPage = new PortfolioPage(page);
    // A new customer on Ether's page.
    await signUpCustomer(page.request, "Alert Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    const eth = await price(page.request, "ETH");
    fact("eth price", eth);

    // An alert "below" a price 2% over the current one: already true.
    await coinPage.goto("ETH");
    await ordersPanel.alertDirectionSelect.selectOption("below");
    await ordersPanel.alertPriceInput.fill(dollars(eth, 1.02));
    await ordersPanel.alertSetButton.click();
    const alertRow = ordersPanel.allAlertRows.first();
    await expect(alertRow).toBeVisible();
    const alertId = (await alertRow.getAttribute("data-testid"))!.replace(
      "alert-row-",
      "",
    );
    fact("alertId", alertId);
    await expect(ordersPanel.alertStatus(alertId)).toHaveText("Fired", {
      timeout: 15_000,
    });

    // An order far below the price waits, and shows on the Portfolio page.
    const placed = await bankApi.exchange.createOrder({
      data: {
        symbol: "ETH",
        side: "buy",
        accountId: checking.id,
        spendCents: 10_000,
        limitMicros: Math.max(1, Math.floor(eth / 2)),
      },
    });
    const order = (await placed.json()).order as { id: string };
    fact("orderId", order.id);
    await portfolioPage.goto();
    await expect(ordersPanel.portfolioOrder(order.id)).toBeVisible();
    // Cancel it there: no open orders left.
    await ordersPanel.portfolioOrderCancelButton(order.id).click();
    await expect(ordersPanel.portfolioOrdersEmpty).toBeVisible();
  });
});
