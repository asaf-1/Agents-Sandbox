// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: people, money and the shop.
import {
  DEMO,
  ownProduct,
  signIn,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { CartButton } from "../../../../framework/pom/shell/CartButton";
import { ProductPage } from "../../../../framework/pom/shop/ProductPage";

// The refusals of react-bank-shop.spec.ts: one type of test per file.
// The gear shop in the browser ("a more real back end", phase 2): the buy
// panel on a product page, the cart in the top bar, the Cart page, checkout,
// the order page and My orders. No two tests share data: each test makes a
// product of its own (ownProduct) and touches only that one.

test.describe("The gear shop (browser)", () => {
  // No dead button on a product that can't be bought.
  test("a backordered product says why instead of showing Add to cart", async ({
    page,
  }) => {
    expected(
      "a Backordered product of the test's own, signed in: 'Backordered' note, no Add to cart button",
    );
    const productPage = new ProductPage(page);
    const product = await ownProduct(page.request, { status: "Backordered" });
    await signUpCustomer(page.request, "Backorder Browser");
    await page.goto(`/app/products/${product.id}`);
    await expect(productPage.backordered).toBeVisible();
    await expect(productPage.addButton).toHaveCount(0);
  });

  // Signed out: a way in, not a broken form.
  test("signed out, the product page offers a log-in and there is no cart", async ({
    page,
  }) => {
    expected(
      "a product of the test's own, signed out: the log-in card, no cart button, no Cart link",
    );
    const appShell = new AppShell(page);
    const cartButton = new CartButton(page);
    const productPage = new ProductPage(page);
    const product = await ownProduct(page.request);
    await page.goto(`/app/products/${product.id}`);
    await expect(productPage.signedOut).toBeVisible();
    await expect(cartButton.buttonLink).toHaveCount(0);
    await expect(appShell.cartLink).toHaveCount(0);
  });

  // Demo accounts look but don't buy.
  test("a demo account sees its price but a read-only note", async ({
    page,
  }) => {
    expected(
      "maya@ on a product of the test's own: the read-only note, no Add to cart",
    );
    const productPage = new ProductPage(page);
    const product = await ownProduct(page.request);
    await signIn(page.request, DEMO.customer);
    await page.goto(`/app/products/${product.id}`);
    await expect(productPage.demo).toBeVisible();
    await expect(productPage.addButton).toHaveCount(0);
  });
});
