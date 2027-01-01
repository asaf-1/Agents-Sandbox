// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: people, the shop and its back office.
import {
  DEMO,
  buy,
  ownProduct,
  signIn,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { StaffShopOrderPage } from "../../../../framework/pom/back-office/StaffShopOrderPage";
import { StaffShopOrdersPage } from "../../../../framework/pom/back-office/StaffShopOrdersPage";

// The refusals of react-bank-backoffice.spec.ts: one type of test per file.

// The shop's back office in the browser ("a more real back end", phase 3):
// the Shop orders list, the staff order page with its two actions, Support's
// read-only view, the customer told in the bell, and the Admin's restock.
// No two tests share data: each test makes a product of its own (ownProduct)
// and touches only that one.

test.describe("The shop's back office (browser)", () => {
  // Support looks; the actions aren't there.
  test("Support sees the order read-only", async ({
    page,
    playwright,
    baseURL,
  }) => {
    expected(
      "Support: the read-only note on the list; on the order, 'Only an Admin can move or refund an order.' and no action buttons",
    );
    const staffShopOrderPage = new StaffShopOrderPage(page);
    const staffShopOrdersPage = new StaffShopOrdersPage(page);
    const admin = await playwright.request.newContext({ baseURL });
    await signIn(admin, DEMO.admin);
    const product = await ownProduct(admin, { stock: 5 });
    const customer = await playwright.request.newContext({ baseURL });
    await signUpCustomer(customer, "Watched Browser Customer");
    const { order } = await buy(customer, product.id);

    await signIn(page.request, DEMO.support);
    await staffShopOrdersPage.goto();
    await expect(staffShopOrdersPage.readonly).toBeVisible();
    await staffShopOrderPage.goto(order.id);
    await expect(staffShopOrderPage.note).toHaveText(
      "Only an Admin can move or refund an order.",
    );
    await expect(staffShopOrderPage.advanceButton).toHaveCount(0);
    await expect(staffShopOrderPage.refundButton).toHaveCount(0);
    await customer.dispose();
    await admin.dispose();
  });

  // A customer has no back office.
  test("a customer has no Shop orders page and no link to it", async ({
    page,
  }) => {
    expected("a customer: the no-access card, and no Shop orders link");
    const appShell = new AppShell(page);
    const staffShopOrdersPage = new StaffShopOrdersPage(page);
    await signUpCustomer(page.request, "Nosy Customer");
    await staffShopOrdersPage.goto();
    await expect(staffShopOrdersPage.forbidden).toBeVisible();
    await expect(appShell.staffShopOrdersLink).toHaveCount(0);
  });
});
