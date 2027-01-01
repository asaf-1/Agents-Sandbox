// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The type of a browser page.
import type { Page } from "@playwright/test";
// The demo Admin's email (a plain value).
import { DEMO } from "../../../../framework/helpers/bank";
// Sign-up and staff sign-in through the forms, the accounts as the Bank page
// shows them, and money read back off the page.
import {
  accountsOnPage,
  centsOf,
  signInStaffWithForm,
  signUpWithForm,
  type AccountOnPage,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { CartPage } from "../../../../framework/pom/shop/CartPage";
import { ProductPage } from "../../../../framework/pom/shop/ProductPage";
import { ShopOrdersPage } from "../../../../framework/pom/shop/ShopOrdersPage";

// The unhappy side of react-bank-shop-staff-flow.spec.ts, used only through
// the page: more than the shelf holds, more than the account holds, and a
// product that sells out while it is in the cart. Nothing is bought and no
// money moves. Screens: the product page, Cart, My orders, Bank. No two tests
// share data: each makes products of its own (the ownProduct fixture).

// Puts some of one product in the cart from its page, and opens the cart.
async function addToCartOnPage(
  page: Page,
  productId: string,
  quantity: number,
): Promise<void> {
  const cartPage = new CartPage(page);
  const productPage = new ProductPage(page);
  await page.goto(`/app/products/${productId}`);
  await productPage.quantityInput.fill(String(quantity));
  await productPage.addButton.click();
  await productPage.goCartLink.click();
  await expect(cartPage.qty(productId), `the cart has ${quantity}`).toHaveText(
    String(quantity),
  );
}

// Nothing was bought: no orders, and the same money on the Bank page.
async function expectNothingBought(
  page: Page,
  accounts: AccountOnPage[],
): Promise<void> {
  const shopOrdersPage = new ShopOrdersPage(page);
  await shopOrdersPage.goto();
  await expect(shopOrdersPage.empty, "My orders is empty").toBeVisible();
  expect(
    await accountsOnPage(page),
    "the Bank page shows the same accounts and balances",
  ).toEqual(accounts);
}

test.describe("The shop, refused (UI only)", { tag: "@ui-only" }, () => {
  // Too many for the shelf, then too dear for the account.
  test("more than the shelf holds and more than the account holds are refused, and nothing is bought", async ({
    page,
    ownProduct,
  }) => {
    expected(
      "with 2 in stock, a third says 'Only 2 of … in stock.' and the cart stays at 2; a product one cent dearer than Checking says 'The account doesn't have enough money for this.'; no orders and both balances unchanged",
    );
    const cartPage = new CartPage(page);

    const accounts =
      await test.step("sign up with the form and read both accounts", async () => {
        await signUpWithForm(page, "Window Shopper");
        return accountsOnPage(page);
      });
    const [checking] = accounts;

    await test.step("a third one of a product with two in stock", async () => {
      const scarce = await ownProduct({ stock: 2 });
      await addToCartOnPage(page, scarce.id, 2);
      await cartPage.moreButton(scarce.id).click();
      await expect(
        cartPage.changeError,
        "the cart says how many there are",
      ).toHaveText(`Only 2 of ${scarce.name} in stock.`);
      await expect(cartPage.qty(scarce.id), "and stays at two").toHaveText("2");
      await cartPage.removeButton(scarce.id).click();
      await expect(cartPage.empty, "taken out of the cart").toBeVisible();
    });

    await test.step("a product one cent dearer than Checking holds", async () => {
      const dear = await ownProduct({
        stock: 1,
        listPriceCents: centsOf(checking.balance) + 1,
      });
      await addToCartOnPage(page, dear.id, 1);
      await cartPage.accountSelect.selectOption(checking.id);
      await cartPage.payButton.click();
      await expect(
        cartPage.payError,
        "the cart says the money isn't there",
      ).toHaveText("The account doesn't have enough money for this.");
      await expect(page, "still on the cart").toHaveURL(/\/app\/shop\/cart$/);
    });

    await test.step("no order, and the same money", async () => {
      await expectNothingBought(page, accounts);
    });
  });

  // The last one goes while the customer is looking at the cart.
  test("a product that sells out while it is in the cart can't be paid for", async ({
    page,
    browser,
    baseURL,
    ownProduct,
  }) => {
    // Two browsers, a sign-up and a staff sign-in: three times the usual
    // limit, like the other two-sided flows, so a slower GitHub runner doesn't
    // cut it off.
    test.slow();
    expected(
      "one in the cart; the Admin sets the stock to 0; Pay says 'Only 0 of … in stock.', then the cart says the line must be fixed and Pay is off; no orders and both balances unchanged",
    );
    const cartPage = new CartPage(page);
    const product = await ownProduct({ stock: 1 });

    const accounts =
      await test.step("the customer signs up and puts the last one in the cart", async () => {
        await signUpWithForm(page, "Too Late Buyer");
        const before = await accountsOnPage(page);
        await addToCartOnPage(page, product.id, 1);
        return before;
      });

    await test.step("the Admin sets the stock to 0", async () => {
      const adminContext = await browser.newContext({ baseURL });
      const admin = await adminContext.newPage();
      const adminProductPage = new ProductPage(admin);
      await signInStaffWithForm(admin, DEMO.admin);
      await admin.goto(`/app/products/${product.id}`);
      await adminProductPage.restockStockInput.fill("0");
      await adminProductPage.restockSaveButton.click();
      await expect(
        adminProductPage.restockSaved,
        "the shelf is empty",
      ).toHaveText("Stock set to 0.");
      await adminContext.close();
    });

    await test.step("Pay is refused, and the cart says why", async () => {
      await cartPage.payButton.click();
      await expect(cartPage.payError, "the bank says it is gone").toHaveText(
        `Only 0 of ${product.name} in stock.`,
      );
      await expect(
        cartPage.blocked,
        "the cart asks to fix the line",
      ).toBeVisible();
      await expect(cartPage.payButton, "and Pay is off").toBeDisabled();
    });

    await test.step("no order, and the same money", async () => {
      await expectNothingBought(page, accounts);
    });
  });
});
