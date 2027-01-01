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
import { StaffShopOrderPage } from "../../../framework/pom/back-office/StaffShopOrderPage";
import { StaffShopOrdersPage } from "../../../framework/pom/back-office/StaffShopOrdersPage";

// The sanity test of the Shop orders screen (/app/admin/shop-orders): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-staff-orders-smoke.spec.ts.

test("the Shop orders screen's buttons, drop-downs and links work", async ({
  page,
  request,
}) => {
  expected(
    "the demo Admin: the filters change the list; the order opens, and the way back returns",
  );
  const staffShopOrderPage = new StaffShopOrderPage(page);
  const staffShopOrdersPage = new StaffShopOrdersPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(request, "Ordering Customer");
  const { order } = await buy(request, (await ownProduct(request)).id);
  await signIn(page.request, DEMO.admin);

  await staffShopOrdersPage.goto();

  await test.step("the filters change the list", async () => {
    for (const filter of ["packed", "shipped", "delivered", "refunded"]) {
      await staffShopOrdersPage.filterButton(filter).click();
      await expect(
        staffShopOrdersPage.filterButton(filter),
        `${filter} is chosen`,
      ).toHaveAttribute("aria-pressed", "true");
      await expect(
        staffShopOrdersPage.row(order.id),
        "the new order is not in it",
      ).toHaveCount(0);
    }
    await staffShopOrdersPage.filterButton("placed").click();
    await expect(
      staffShopOrdersPage.row(order.id),
      "To pack has it",
    ).toBeVisible();
  });

  await test.step("the order opens, and the way back returns", async () => {
    await staffShopOrdersPage.link(order.id).click();
    await expect(
      staffShopOrderPage.actions,
      "the order's buttons",
    ).toBeVisible();
    await staffShopOrderPage.backLink.click();
    await expect(staffShopOrdersPage.filter, "the list again").toBeVisible();
  });
});
