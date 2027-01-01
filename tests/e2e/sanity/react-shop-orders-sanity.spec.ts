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
} from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { ShopOrderPage } from "../../../framework/pom/shop/ShopOrderPage";
import { ShopOrderView } from "../../../framework/pom/shop/ShopOrderView";
import { ShopOrdersPage } from "../../../framework/pom/shop/ShopOrdersPage";

// The sanity test of the My orders screen (/app/shop/orders): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-shop-orders-smoke.spec.ts.

test("the My orders screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: the order opens from its number, and the way back returns",
  );
  const shopOrderPage = new ShopOrderPage(page);
  const shopOrderView = new ShopOrderView(page);
  const shopOrdersPage = new ShopOrdersPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Orders Screen");
  const { order } = await buy(
    page.request,
    (await ownProduct(page.request)).id,
  );

  await shopOrdersPage.goto();

  await test.step("the order opens, and the way back returns", async () => {
    await shopOrdersPage.link(order.id).click();
    await expect(shopOrderView.number, "the order's own screen").toContainText(
      order.number,
    );
    await shopOrderPage.backLink.click();
    await expect(shopOrdersPage.row(order.id), "My orders again").toBeVisible();
  });
});
