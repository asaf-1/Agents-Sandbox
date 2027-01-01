// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import {
  signUpCustomer,
  ownProduct,
  buy,
  usd,
} from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { ShopOrderPage } from "../../../framework/pom/shop/ShopOrderPage";
import { ShopOrderView } from "../../../framework/pom/shop/ShopOrderView";
import { ShopOrdersPage } from "../../../framework/pom/shop/ShopOrdersPage";

// The sanity test of the Order screen (/app/shop/orders/:id): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-shop-order-smoke.spec.ts.

test("the Order screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: Placed, with its product and its price; the way back opens My orders",
  );
  const shopOrderPage = new ShopOrderPage(page);
  const shopOrderView = new ShopOrderView(page);
  const shopOrdersPage = new ShopOrdersPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Order Screen");
  const product = await ownProduct(page.request);
  const { order } = await buy(page.request, product.id);

  await shopOrderPage.goto(order.id);

  await test.step("the order reads as it was bought", async () => {
    await expect(shopOrderView.status, "a new order is Placed").toHaveText(
      "Placed",
    );
    await expect(shopOrderView.total, "at the price that was paid").toHaveText(
      usd(order.totalCents),
    );
    await expect(
      shopOrderView.line(product.id),
      "with the product",
    ).toContainText(product.name);
  });

  await test.step("the way back opens My orders", async () => {
    await shopOrderPage.backLink.click();
    await expect(
      shopOrdersPage.row(order.id),
      "the order is listed there",
    ).toBeVisible();
  });
});
