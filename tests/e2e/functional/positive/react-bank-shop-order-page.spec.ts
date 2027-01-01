// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The demo Admin's email.
import { DEMO } from "../../../../framework/helpers/bank";
// Sign-up and staff sign-in through the forms, and the id at the end of a
// test id.
import {
  idFromTestId,
  signInStaffWithForm,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { CartPage } from "../../../../framework/pom/shop/CartPage";
import { ProductPage } from "../../../../framework/pom/shop/ProductPage";
import { ShopOrderPage } from "../../../../framework/pom/shop/ShopOrderPage";
import { ShopOrderView } from "../../../../framework/pom/shop/ShopOrderView";
import { ShopOrdersPage } from "../../../../framework/pom/shop/ShopOrdersPage";

// A shop order's own page (/app/shop/orders/:id), used only through the page
// (md/plans/ui-only-tests-plan.md, Part A4). No two tests share data: the
// test makes a product of its own (the ownProduct fixture, with none in
// stock), and the demo Admin stocks it from the product page's restock panel.

test.describe("Shop order page (UI only)", { tag: "@ui-only" }, () => {
  // Bought through the shop, the order opens on its own page; My orders
  // leads back to it.
  test("an order bought in the shop opens on its own page and My orders leads back to it", async ({
    page,
    browser,
    baseURL,
    ownProduct,
  }) => {
    expected(
      "a product of the test's own stocked to 10; Pay opens the order page, Placed, total = the product page's price; My orders lists it; its link opens the same order",
    );
    const cartPage = new CartPage(page);
    const productPage = new ProductPage(page);
    const shopOrderPage = new ShopOrderPage(page);
    const shopOrderView = new ShopOrderView(page);
    const shopOrdersPage = new ShopOrdersPage(page);
    const product = await ownProduct({ stock: 0 });

    // The demo Admin, in their own browser, stocks the product.
    await test.step("the demo Admin signs in with the form and sets the stock to 10", async () => {
      const adminContext = await browser.newContext({ baseURL });
      const admin = await adminContext.newPage();
      const adminProductPage = new ProductPage(admin);
      await signInStaffWithForm(admin, DEMO.admin);
      await admin.goto(`/app/products/${product.id}`);
      await adminProductPage.restockStockInput.fill("10");
      await adminProductPage.restockSaveButton.click();
      await expect(
        adminProductPage.restockSaved,
        "the restock panel confirms the new stock",
      ).toHaveText("Stock set to 10.");
      await adminContext.close();
    });

    await test.step("a customer signs up with the form", async () => {
      await signUpWithForm(page, "Order Page Shopper");
    });

    // The price comes from the page, never from the test.
    let price = "";
    await test.step("the customer adds one to the cart from the product page", async () => {
      await page.goto(`/app/products/${product.id}`);
      price = await productPage.yourPrice.innerText();
      fact("price", price);
      await productPage.quantityInput.fill("1");
      await productPage.addButton.click();
      await expect(
        productPage.added,
        "the panel says one was added",
      ).toContainText("Added 1");
    });

    await test.step("the customer pays from the cart", async () => {
      await productPage.goCartLink.click();
      await expect(
        cartPage.total,
        "the cart totals one at the product page's price",
      ).toHaveText(price);
      await cartPage.payButton.click();
    });

    // Pay opens the order's own page.
    let orderId = "";
    let orderNumber = "";
    await test.step("the order opens on its own page", async () => {
      await expect(page, "Pay opens the order's own address").toHaveURL(
        /\/app\/shop\/orders\/[0-9a-f-]{36}$/,
      );
      orderId = page.url().split("/shop/orders/")[1];
      await expect(shopOrderPage.root, "the order page is shown").toBeVisible();
      await expect(shopOrderView.status, "a new order is Placed").toHaveText(
        "Placed",
      );
      await expect(
        shopOrderView.total,
        "the order's total is the price paid",
      ).toHaveText(price);
      orderNumber = await shopOrderView.number.innerText();
      fact("order", `${orderNumber} (${orderId})`);
    });

    await test.step("My orders, from the breadcrumb, lists the order", async () => {
      await shopOrderPage.backLink.click();
      await expect(page, "the breadcrumb goes to My orders").toHaveURL(
        /\/app\/shop\/orders$/,
      );
      const row = shopOrdersPage.allRows;
      await expect(row, "My orders lists one order").toHaveCount(1);
      expect(
        await idFromTestId(row, "shop-order-row-"),
        "the listed order is the one just bought",
      ).toBe(orderId);
    });

    await test.step("the order's link opens the same order again", async () => {
      await shopOrdersPage.link(orderId).click();
      await expect(shopOrderView.number, "the same order number").toHaveText(
        orderNumber,
      );
      await expect(shopOrderView.status, "still Placed").toHaveText("Placed");
    });
  });
});
