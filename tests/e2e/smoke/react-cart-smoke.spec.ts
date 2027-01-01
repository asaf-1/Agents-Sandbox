// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// A status check that says what the server answered.
import { expectStatus } from "../../../framework/helpers/apiCheck";
// The bank helpers: what this screen needs before it is opened.
import {
  signUpCustomer,
  ownProduct,
  addToCart,
} from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { CartPage } from "../../../framework/pom/shop/CartPage";

// The smoke test of the Cart screen (/app/shop/cart): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-cart-sanity.spec.ts.

test("the Cart screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Cart', the menu, and 13 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const cartPage = new CartPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Cart Screen");
  const product = await ownProduct(page.request);
  await expectStatus(
    await addToCart(page.request, product.id),
    201,
    "one is in the cart",
  );

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await cartPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText("Cart");
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(cartPage.linesTable, "the lines").toBeVisible();
    await expect(cartPage.line(product.id), "the product's line").toBeVisible();
    await expect(cartPage.qty(product.id), "how many").toBeVisible();
    await expect(cartPage.lessButton(product.id), "one less").toBeVisible();
    await expect(cartPage.moreButton(product.id), "one more").toBeVisible();
    await expect(cartPage.removeButton(product.id), "Remove").toBeVisible();
    await expect(cartPage.summary, "the summary").toBeVisible();
    await expect(cartPage.items, "the items").toBeVisible();
    await expect(cartPage.subtotal, "the subtotal").toBeVisible();
    await expect(cartPage.discount, "the discount").toBeVisible();
    await expect(cartPage.total, "the total").toBeVisible();
    await expect(
      cartPage.accountSelect,
      "the account to pay from",
    ).toBeVisible();
    await expect(cartPage.payButton, "Pay").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
