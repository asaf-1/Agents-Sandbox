// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The demo Admin's email (a plain value).
import { DEMO } from "../../../../framework/helpers/bank";
// Sign-up and staff sign-in through the forms, and the accounts as the Bank
// page shows them.
import {
  accountsOnPage,
  signInStaffWithForm,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { CartPage } from "../../../../framework/pom/shop/CartPage";
import { NotificationsPage } from "../../../../framework/pom/you/NotificationsPage";
import { ProductPage } from "../../../../framework/pom/shop/ProductPage";
import { ShopOrderView } from "../../../../framework/pom/shop/ShopOrderView";
import { StaffShopOrderPage } from "../../../../framework/pom/back-office/StaffShopOrderPage";
import { StaffShopOrdersPage } from "../../../../framework/pom/back-office/StaffShopOrdersPage";

// The shop from both sides, used only through the page
// (md/plans/ui-only-tests-plan.md, Part A+, A14): the customer buys, the demo
// Admin finds the order on Shop orders, packs it and refunds it, and the
// customer sees each step, is told in the bell, and gets the money back.
// Screens: the product page, Cart, the order page, Shop orders (list and one
// order), Notifications, Bank. No two tests share data: the test makes a
// product of its own (the ownProduct fixture, with none in stock), and the
// Admin stocks it first.

test.describe("Shop back office (UI only)", { tag: "@ui-only" }, () => {
  test("the customer buys, the Admin packs and refunds on Shop orders, and the customer sees each step and the money back", async ({
    page,
    browser,
    baseURL,
    ownProduct,
  }) => {
    // One of the longest UI-only tests (12.6 s on the PC): three times the
    // usual limit, so a slower GitHub runner doesn't cut it off.
    test.slow();
    expected(
      "a product of the test's own stocked; the order Placed; the Admin finds it under Placed with the customer's name, Mark packed -> Packed, Refund -> Refunded; the customer sees Packed, then Refunded, Notifications 'packed' and 'refunded', and Checking back where it started",
    );
    const bankPage = new BankPage(page);
    const cartPage = new CartPage(page);
    const notificationsPage = new NotificationsPage(page);
    const productPage = new ProductPage(page);
    const shopOrderView = new ShopOrderView(page);
    const product = await ownProduct({ stock: 0 });
    const adminContext = await browser.newContext({ baseURL });
    const admin = await adminContext.newPage();
    const adminProductPage = new ProductPage(admin);
    const adminShopOrderView = new ShopOrderView(admin);
    const adminStaffShopOrderPage = new StaffShopOrderPage(admin);
    const adminStaffShopOrdersPage = new StaffShopOrdersPage(admin);

    await test.step("the Admin signs in with the form and stocks the product", async () => {
      await signInStaffWithForm(admin, DEMO.admin);
      await admin.goto(`/app/products/${product.id}`);
      await adminProductPage.restockStockInput.fill("10");
      await adminProductPage.restockSaveButton.click();
      await expect(
        adminProductPage.restockSaved,
        "the stock is set",
      ).toHaveText("Stock set to 10.");
    });

    // The customer's Checking before buying: the refund must bring it back.
    const [checking] =
      await test.step("the customer signs up and reads Checking", async () => {
        await signUpWithForm(page, "Gear Collector");
        return accountsOnPage(page);
      });

    let orderId = "";
    let orderNumber = "";
    await test.step("the customer buys one and lands on the order", async () => {
      await page.goto(`/app/products/${product.id}`);
      await productPage.quantityInput.fill("1");
      await productPage.addButton.click();
      await productPage.goCartLink.click();
      await cartPage.payButton.click();
      await expect(shopOrderView.status, "the new order is Placed").toHaveText(
        "Placed",
      );
      orderId = page.url().split("/shop/orders/")[1];
      orderNumber = await shopOrderView.number.innerText();
      fact("order", `${orderNumber} (${orderId})`);
    });

    await test.step("the Admin finds it under Placed on Shop orders and opens it", async () => {
      await adminStaffShopOrdersPage.goto();
      await expect(
        adminStaffShopOrdersPage.filterButton("placed"),
        "Shop orders starts on Placed",
      ).toHaveAttribute("aria-pressed", "true");
      await adminStaffShopOrdersPage.link(orderId).click();
      await expect(
        adminShopOrderView.customer,
        "the staff order page names the customer",
      ).toContainText("Gear Collector");
    });

    await test.step("the Admin marks it packed", async () => {
      await adminStaffShopOrderPage.advanceButton.click();
      await adminStaffShopOrderPage.confirmButton.click();
      await expect(
        adminShopOrderView.status,
        "the order is Packed for staff",
      ).toHaveText("Packed");
    });

    await test.step("the customer sees Packed", async () => {
      await page.reload();
      await expect(
        shopOrderView.status,
        "the customer's order page says Packed",
      ).toHaveText("Packed");
    });

    await test.step("the Admin refunds it", async () => {
      await adminStaffShopOrderPage.refundButton.click();
      await adminStaffShopOrderPage.confirmButton.click();
      await expect(
        adminShopOrderView.status,
        "the order is Refunded for staff",
      ).toHaveText("Refunded");
      await expect(
        adminStaffShopOrderPage.note,
        "no actions are left",
      ).toHaveText("This order was refunded.");
    });

    await test.step("the customer sees Refunded, is told both steps, and has the money back", async () => {
      await page.reload();
      await expect(
        shopOrderView.status,
        "the customer's order page says Refunded",
      ).toHaveText("Refunded");
      await notificationsPage.goto();
      const list = notificationsPage.list;
      await expect(list, "told it was packed").toContainText(
        `Order ${orderNumber} packed`,
      );
      await expect(list, "told it was refunded").toContainText(
        `Order ${orderNumber} refunded`,
      );
      await bankPage.goto();
      await expect(
        bankPage.balance(checking.id),
        "Checking is back where it was before buying",
      ).toHaveText(checking.balance);
    });

    await adminContext.close();
  });
});
