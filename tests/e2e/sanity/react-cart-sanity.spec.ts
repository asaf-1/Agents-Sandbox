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
  moneyAccounts,
  ownProduct,
  addToCart,
} from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { CartPage } from "../../../framework/pom/shop/CartPage";

// The sanity test of the Cart screen (/app/shop/cart): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-cart-smoke.spec.ts.

test("the Cart screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: one more, one less, the account drop-down and Remove each do their part",
  );
  const cartPage = new CartPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Cart Screen");
  const [, savings] = (await moneyAccounts(page.request)).accounts;
  const product = await ownProduct(page.request);
  await expectStatus(
    await addToCart(page.request, product.id),
    201,
    "one is in the cart",
  );

  await cartPage.goto();

  await test.step("one more and one less change the quantity and the total", async () => {
    const one = await cartPage.total.innerText();
    await cartPage.moreButton(product.id).click();
    await expect(cartPage.qty(product.id), "two now").toHaveText("2");
    await expect(cartPage.total, "the total grows").not.toHaveText(one);
    await cartPage.lessButton(product.id).click();
    await expect(cartPage.qty(product.id), "one again").toHaveText("1");
    await expect(cartPage.total, "at the first total").toHaveText(one);
  });

  await test.step("the account drop-down changes", async () => {
    await cartPage.accountSelect.selectOption(savings.id);
    await expect(cartPage.accountSelect, "Savings is picked").toHaveValue(
      savings.id,
    );
  });

  await test.step("Remove empties the cart", async () => {
    await cartPage.removeButton(product.id).click();
    await expect(cartPage.empty, "the cart is empty").toBeVisible();
  });
});
