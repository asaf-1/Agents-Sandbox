// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, ownProduct } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { CartButton } from "../../../framework/pom/shell/CartButton";
import { CartPage } from "../../../framework/pom/shop/CartPage";
import { ProductPage } from "../../../framework/pom/shop/ProductPage";
import { ProductsPage } from "../../../framework/pom/shop/ProductsPage";

// The sanity test of the Product screen (/app/products/:id): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-product-smoke.spec.ts.

test("the Product screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: two are added and counted on the top bar; Go to cart and the way back open their screens",
  );
  const cartButton = new CartButton(page);
  const cartPage = new CartPage(page);
  const productPage = new ProductPage(page);
  const productsPage = new ProductsPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Product Screen");
  const product = await ownProduct(page.request, { stock: 5 });

  await productPage.goto(product.id);

  await test.step("the quantity and Add to cart", async () => {
    await productPage.quantityInput.fill("2");
    await productPage.addButton.click();
    await expect(productPage.added, "two are in the cart").toContainText(
      "Added 2",
    );
    await expect(productPage.inCart, "the panel says so too").toBeVisible();
    await expect(
      cartButton.count,
      "and so does the cart on the top bar",
    ).toContainText("2");
  });

  await test.step("Go to cart opens the cart with them", async () => {
    await productPage.goCartLink.click();
    await expect(cartPage.qty(product.id), "two in the cart").toHaveText("2");
    await page.goBack();
    await expect(
      productPage.detail,
      "Back returns to the product",
    ).toBeVisible();
  });

  await test.step("the way back opens Products", async () => {
    await productPage.backLink.click();
    await expect(productsPage.grid, "the products").toBeVisible();
  });
});
