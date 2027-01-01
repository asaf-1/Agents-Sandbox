// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: people, the shop and its back office.
import {
  DEMO,
  buy,
  moveOrder,
  ownProduct,
  signIn,
  signUpCustomer,
  usd,
} from "../../../../framework/helpers/bank";
import { NotificationBell } from "../../../../framework/pom/shell/NotificationBell";
import { NotificationsPage } from "../../../../framework/pom/you/NotificationsPage";
import { ProductPage } from "../../../../framework/pom/shop/ProductPage";
import { ShopOrderView } from "../../../../framework/pom/shop/ShopOrderView";
import { StaffShopOrderPage } from "../../../../framework/pom/back-office/StaffShopOrderPage";
import { StaffShopOrdersPage } from "../../../../framework/pom/back-office/StaffShopOrdersPage";

// The shop's back office in the browser ("a more real back end", phase 3):
// the Shop orders list, the staff order page with its two actions, Support's
// read-only view, the customer told in the bell, and the Admin's restock.
// No two tests share data: each test makes a product of its own (ownProduct)
// and touches only that one.

test.describe("The shop's back office (browser)", () => {
  // An Admin packs an order, then refunds it.
  test("an Admin packs and refunds an order from Shop orders", async ({
    page,
    playwright,
    baseURL,
  }) => {
    expected(
      "the order in 'To pack'; its page names the customer; Mark packed -> Packed; Refund -> Refunded with the total refunded; three steps; no actions left",
    );
    const shopOrderView = new ShopOrderView(page);
    const staffShopOrderPage = new StaffShopOrderPage(page);
    const staffShopOrdersPage = new StaffShopOrdersPage(page);
    const admin = await playwright.request.newContext({ baseURL });
    await signIn(admin, DEMO.admin);
    const product = await ownProduct(admin, { stock: 5 });
    const customer = await playwright.request.newContext({ baseURL });
    await signUpCustomer(customer, "Backoffice Customer");
    const { order } = await buy(customer, product.id);

    // The Admin finds the order waiting to be packed and opens it.
    await signIn(page.request, DEMO.admin);
    await staffShopOrdersPage.goto();
    await expect(staffShopOrdersPage.filterButton("placed")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await staffShopOrdersPage.link(order.id).click();
    await expect(shopOrderView.customer).toContainText("Backoffice Customer");

    // Pack it.
    await staffShopOrderPage.advanceButton.click();
    await expect(staffShopOrderPage.dialog).toBeVisible();
    await staffShopOrderPage.confirmButton.click();
    await expect(shopOrderView.status).toHaveText("Packed");

    // Refund it.
    await staffShopOrderPage.refundButton.click();
    await staffShopOrderPage.confirmButton.click();
    await expect(shopOrderView.status).toHaveText("Refunded");
    await expect(shopOrderView.refunded).toHaveText(usd(order.totalCents));
    await expect(shopOrderView.event).toHaveCount(3);
    await expect(staffShopOrderPage.note).toHaveText(
      "This order was refunded.",
    );
    await customer.dispose();
    await admin.dispose();
  });

  // The customer hears about each step.
  test("the customer is told in the bell when their order moves", async ({
    page,
    playwright,
    baseURL,
  }) => {
    expected(
      "after the Admin packs it, the customer's notifications show 'Order SO-… packed' and the receipt",
    );
    const notificationBell = new NotificationBell(page);
    const notificationsPage = new NotificationsPage(page);
    const admin = await playwright.request.newContext({ baseURL });
    await signIn(admin, DEMO.admin);
    const product = await ownProduct(admin, { stock: 5 });
    await signUpCustomer(page.request, "Told Customer");
    const { order } = await buy(page.request, product.id);
    expect((await moveOrder(admin, order.id, "packed")).status()).toBe(200);

    await notificationsPage.goto();
    await expect(
      notificationsPage.notificationsAbout(`Order ${order.number} packed`),
    ).toBeVisible();
    await expect(
      notificationsPage.notificationsAbout(`Order ${order.number} placed`),
    ).toBeVisible();
    await notificationBell.bellButton.click();
    await expect(notificationBell.menu).toContainText(
      `Order ${order.number} packed`,
    );
    await admin.dispose();
  });

  // An Admin restocks from the product page.
  test("an Admin sets a product's stock from its page", async ({ page }) => {
    expected(
      "a product of the test's own: set to 7, 'Stock set to 7.', the page says 7 in stock",
    );
    const productPage = new ProductPage(page);
    const product = await ownProduct(page.request, { stock: 0 });
    await signIn(page.request, DEMO.admin);
    await page.goto(`/app/products/${product.id}`);
    await productPage.restockStockInput.fill("7");
    await productPage.restockSaveButton.click();
    await expect(productPage.restockSaved).toHaveText("Stock set to 7.");
    await expect(productPage.stock).toHaveText("7 in stock");
    fact("stock", 7);
  });
});
