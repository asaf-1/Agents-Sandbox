// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import {
  signUpCustomer,
  signIn,
  DEMO,
  ownProduct,
  buy,
} from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { ShopOrderView } from "../../../framework/pom/shop/ShopOrderView";
import { StaffShopOrderPage } from "../../../framework/pom/back-office/StaffShopOrderPage";
import { StaffShopOrdersPage } from "../../../framework/pom/back-office/StaffShopOrdersPage";

// The sanity test of the Shop order screen (/app/admin/shop-orders/:id): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-staff-order-smoke.spec.ts.

test("the Shop order screen's buttons, drop-downs and links work", async ({
  page,
  request,
}) => {
  expected(
    "the demo Admin: both buttons ask first and Cancel changes nothing; Mark packed moves the order; the way back returns",
  );
  const shopOrderView = new ShopOrderView(page);
  const staffShopOrderPage = new StaffShopOrderPage(page);
  const staffShopOrdersPage = new StaffShopOrdersPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(request, "Packed Customer");
  const { order } = await buy(request, (await ownProduct(request)).id);
  await signIn(page.request, DEMO.admin);

  await staffShopOrderPage.goto(order.id);

  await test.step("Mark packed and Refund ask first, and Cancel changes nothing", async () => {
    for (const button of [
      staffShopOrderPage.advanceButton,
      staffShopOrderPage.refundButton,
    ]) {
      await button.click();
      await expect(staffShopOrderPage.dialog, "it asks first").toBeVisible();
      await staffShopOrderPage.cancelButton.click();
      await expect(staffShopOrderPage.dialog, "Cancel closes it").toHaveCount(
        0,
      );
    }
    await expect(shopOrderView.status, "the order is still Placed").toHaveText(
      "Placed",
    );
  });

  await test.step("Mark packed moves it, and the way back returns", async () => {
    await staffShopOrderPage.advanceButton.click();
    await staffShopOrderPage.confirmButton.click();
    await expect(shopOrderView.status, "the order is Packed").toHaveText(
      "Packed",
    );
    await staffShopOrderPage.backLink.click();
    await expect(
      staffShopOrdersPage.filter,
      "the list of orders",
    ).toBeVisible();
  });
});
