// Smoke for the gear shop in the bank's phone app: Products, a product, the Cart,
// Your orders and an order each open with every part in its place.
//
// Nothing is pressed but what opens the next screen: what the buttons do is in
// tests/mobile/sanity/shop-sanity.spec.ts.

// The run key; scrolling; signing in; the bank's side; looking at a whole screen;
// the result block; the way to a screen; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import { scrollTo } from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import {
  accountsOf,
  deposit,
  ownProduct,
  placeOrder,
  putInCart,
  shopProducts,
  signUpCustomer,
} from "../../../framework/mobile/bankApi";
import { backTo, seeWhole } from "../../../framework/mobile/look";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import { openFromMore } from "../../../framework/mobile/steps";
import { CartPage } from "../../../framework/mobile/pom/shop/CartPage";
import { MorePage } from "../../../framework/mobile/pom/shell/MorePage";
import { OrderPage } from "../../../framework/mobile/pom/shop/OrderPage";
import { OrdersPage } from "../../../framework/mobile/pom/shop/OrdersPage";
import { ProductPage } from "../../../framework/mobile/pom/shop/ProductPage";
import { ProductsPage } from "../../../framework/mobile/pom/shop/ProductsPage";

// The screens, found by their testIDs.
const products = new ProductsPage();
const product = new ProductPage();
const cart = new CartPage();
const orders = new OrdersPage();
const order = new OrderPage();
const more = new MorePage();

describe("Smoke: the shop in the phone app", () => {
  it("Products, a product, the Cart, Your orders and an order show every part", async () => {
    expected(
      "Products: its first and last line; a product: price, stock, in the cart, both buttons; the Cart: a line, the sums, both accounts and Pay; Your orders: the order; the order: its status, line and total; no problem on any",
    );
    // A customer with one order, and one thing in the cart: a product of the
    // test's own. The shop's own products are only looked at.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking, savings] = (await accountsOf(customer)).accounts;
    await deposit(customer, checking.id, 50_000);
    const mine = await ownProduct();
    const placed = await placeOrder(customer, mine.id);
    await putInCart(customer, mine.id);
    const shop = await shopProducts();
    const first = shop[0];
    const last = shop[shop.length - 1];
    fact("products", `${shop.length}, ${first.id} to ${last.id}`);

    await signInOnPhone(customer, uniqueRunKey("mobile-smoke-shop"));
    await openFromMore("products");
    await seeWhole("Products", products, products.problem, [
      ["the first product", products.row(first.id)],
      ["the last product", products.row(last.id)],
    ]);

    await (await scrollTo(products.row(first.id), "up")).click();
    await seeWhole("The product", product, product.problem, [
      ["the customer's price", product.price],
      ["the stock", product.stock],
      ["how many are in the cart", product.inCart],
      ["Add to cart", product.add],
      ["Go to the cart", product.toCart],
    ]);

    await product.toCart.click();
    await seeWhole("Cart", cart, cart.problem, [
      ["the product in it", cart.line(mine.id)],
      ["one less", cart.less(mine.id)],
      ["how many", cart.quantity(mine.id)],
      ["one more", cart.more(mine.id)],
      ["how many things", cart.items],
      ["the subtotal", cart.subtotal],
      ["the total", cart.total],
      ["Checking", cart.from(checking.id)],
      ["Savings", cart.from(savings.id)],
      ["Pay", cart.pay],
    ]);
    await backTo("the product", product);
    await backTo("Products", products);
    await backTo("More", more);

    await openFromMore("orders");
    await seeWhole("Your orders", orders, orders.problem, [
      ["the order", orders.row(placed.id)],
    ]);

    await orders.row(placed.id).click();
    await seeWhole("The order", order, order.problem, [
      ["where it is", order.status],
      ["what is in it", order.line(mine.id)],
      ["its total", order.total],
      ["All your orders", order.toOrders],
    ]);
  });
});
