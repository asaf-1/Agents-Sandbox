// axe-core's Playwright runner, which checks a page for accessibility problems.
import AxeBuilder from "@axe-core/playwright";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: people, money and the shop.
import {
  DEMO,
  addToCart,
  balanceOf,
  moneyAccounts,
  ownProduct,
  signIn,
  signUpCustomer,
  usd,
} from "../../../../framework/helpers/bank";
import { CartButton } from "../../../../framework/pom/shell/CartButton";
import { CartPage } from "../../../../framework/pom/shop/CartPage";
import { ProductPage } from "../../../../framework/pom/shop/ProductPage";
import { ShopOrderView } from "../../../../framework/pom/shop/ShopOrderView";
import { ShopOrdersPage } from "../../../../framework/pom/shop/ShopOrdersPage";

// The gear shop in the browser ("a more real back end", phase 2): the buy
// panel on a product page, the cart in the top bar, the Cart page, checkout,
// the order page and My orders. No two tests share data: each test makes a
// product of its own (ownProduct) and touches only that one.

test.describe("The gear shop (browser)", () => {
  // The whole purchase, clicked through.
  test("a customer buys from the product page and follows the order", async ({
    page,
    playwright,
    baseURL,
  }) => {
    expected(
      "its own product: your price, 2 added, the top bar says 2; the cart totals 2 x the price; Pay opens the order, Placed, one step; stock 10 -> 8; My orders lists it; the balance down by the total; no cart count left; no axe violations on the cart and the order",
    );
    const cartButton = new CartButton(page);
    const cartPage = new CartPage(page);
    const productPage = new ProductPage(page);
    const shopOrderView = new ShopOrderView(page);
    const shopOrdersPage = new ShopOrdersPage(page);
    const admin = await playwright.request.newContext({ baseURL });
    await signIn(admin, DEMO.admin);
    const product = await ownProduct(admin, { stock: 10 });
    await signUpCustomer(page.request, "Browser Shopper");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    const total = 2 * product.listPriceCents;
    fact("total", total);

    // The product page: the price, how many, Add to cart.
    await page.goto(`/app/products/${product.id}`);
    await expect(productPage.yourPrice).toHaveText(usd(product.listPriceCents));
    await expect(productPage.loyalty).toContainText("No loyalty discount yet.");
    await productPage.quantityInput.fill("2");
    await productPage.addButton.click();
    await expect(productPage.added).toContainText("Added 2");
    await expect(cartButton.count).toHaveText("2");

    // The cart, then Pay.
    await productPage.goCartLink.click();
    await expect(cartPage.root).toBeVisible();
    await expect(cartPage.qty(product.id)).toHaveText("2");
    await expect(cartPage.total).toHaveText(usd(total));
    const cartScan = await new AxeBuilder({ page }).analyze();
    fact("cart violations", cartScan.violations.length);
    expect(cartScan.violations).toEqual([]);
    await cartPage.accountSelect.selectOption(checking.id);
    await cartPage.payButton.click();

    // The order page.
    await expect(page).toHaveURL(/\/app\/shop\/orders\/[0-9a-f-]{36}/);
    await expect(shopOrderView.status).toHaveText("Placed");
    await expect(shopOrderView.total).toHaveText(usd(total));
    await expect(shopOrderView.line(product.id)).toBeVisible();
    await expect(shopOrderView.event).toHaveCount(1);
    await expect(cartButton.count).toHaveCount(0);
    const orderScan = await new AxeBuilder({ page }).analyze();
    fact("order violations", orderScan.violations.length);
    expect(orderScan.violations).toEqual([]);

    // The stock, My orders, and the money.
    await page.goto(`/app/products/${product.id}`);
    await expect(productPage.stock).toHaveText("8 in stock");
    await shopOrdersPage.goto();
    await expect(shopOrdersPage.allRows).toHaveCount(1);
    expect(await balanceOf(page.request, checking.id)).toBe(
      checking.balanceCents - total,
    );
    await admin.dispose();
  });

  // The cart's own controls.
  test("the cart changes a quantity and removes a line", async ({
    page,
    playwright,
    baseURL,
  }) => {
    expected(
      "its own product x1 in the cart; + makes it 2 and the total 2 x the price; remove empties the cart",
    );
    const cartPage = new CartPage(page);
    const admin = await playwright.request.newContext({ baseURL });
    await signIn(admin, DEMO.admin);
    const product = await ownProduct(admin, { stock: 10 });
    await signUpCustomer(page.request, "Cart Tinkerer");
    expect((await addToCart(page.request, product.id, 1)).status()).toBe(201);

    await cartPage.goto();
    await expect(cartPage.qty(product.id)).toHaveText("1");
    await cartPage.moreButton(product.id).click();
    await expect(cartPage.qty(product.id)).toHaveText("2");
    await expect(cartPage.total).toHaveText(usd(2 * product.listPriceCents));
    await cartPage.removeButton(product.id).click();
    await expect(cartPage.empty).toBeVisible();
    await admin.dispose();
  });
});
