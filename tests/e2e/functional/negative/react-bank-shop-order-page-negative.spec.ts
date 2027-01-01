// Node's random UUID, for an order address nobody has.
import { randomUUID } from "node:crypto";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Sign-up and staff sign-in through the forms, and the id at the end of a
// test id.
import { signUpWithForm } from "../../../../framework/helpers/bankUi";
import { ShopOrderPage } from "../../../../framework/pom/shop/ShopOrderPage";
import { ShopOrderView } from "../../../../framework/pom/shop/ShopOrderView";
import { ShopOrdersPage } from "../../../../framework/pom/shop/ShopOrdersPage";

// The refusals of react-bank-shop-order-page.spec.ts: one type of test per file.

// A shop order's own page (/app/shop/orders/:id), used only through the page
// (md/plans/ui-only-tests-plan.md, Part A4). No two tests share data: the
// test makes a product of its own (the ownProduct fixture, with none in
// stock), and the demo Admin stocks it from the product page's restock panel.

test.describe("Shop order page (UI only)", { tag: "@ui-only" }, () => {
  // An order address nobody has: the bank's own message, and a way back.
  test("an order address that doesn't exist shows the bank's error", async ({
    page,
  }) => {
    expected(
      "a made-up order id: 'There's no such order.'; My orders from the breadcrumb, with no orders",
    );
    const shopOrderPage = new ShopOrderPage(page);
    const shopOrderView = new ShopOrderView(page);
    const shopOrdersPage = new ShopOrdersPage(page);
    const missing = randomUUID();
    fact("order id", missing);

    await test.step("sign up with the form", async () => {
      await signUpWithForm(page, "Lost Order");
    });

    await test.step("open an order address that doesn't exist", async () => {
      await shopOrderPage.goto(missing);
      await expect(
        shopOrderPage.error,
        "the page shows the bank's answer",
      ).toHaveText("There's no such order.");
      await expect(shopOrderView.status, "no order is shown").toHaveCount(0);
    });

    await test.step("the breadcrumb goes back to My orders", async () => {
      await shopOrderPage.backLink.click();
      await expect(
        shopOrdersPage.empty,
        "a new customer has no orders",
      ).toBeVisible();
    });
  });
});
