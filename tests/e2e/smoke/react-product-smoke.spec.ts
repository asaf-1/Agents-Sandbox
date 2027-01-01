// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, ownProduct } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { ProductPage } from "../../../framework/pom/shop/ProductPage";

// The smoke test of the Product screen (/app/products/:id): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-product-sanity.spec.ts.

test("the Product screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'the product's name', the menu, and 13 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const productPage = new ProductPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Product Screen");
  const product = await ownProduct(page.request, { stock: 5 });

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await productPage.goto(product.id);
    await expect(appShell.heading, "the heading names it").toHaveText(
      product.name,
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(productPage.detail, "the product").toBeVisible();
    await expect(productPage.breadcrumb, "where you are").toBeVisible();
    await expect(productPage.backLink, "the way back").toBeVisible();
    await expect(productPage.sku, "its number").toBeVisible();
    await expect(productPage.category, "its category").toBeVisible();
    await expect(productPage.price, "its price").toBeVisible();
    await expect(productPage.stock, "its stock").toBeVisible();
    await expect(productPage.detailStatus, "its status").toBeVisible();
    await expect(productPage.panel, "the buy panel").toBeVisible();
    await expect(productPage.yourPrice, "your price").toBeVisible();
    await expect(productPage.loyalty, "your discount").toBeVisible();
    await expect(productPage.quantityInput, "how many").toBeVisible();
    await expect(productPage.addButton, "Add to cart").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
