// Sanity for the gear shop in the bank's phone app: Products, a product, the Cart,
// Your orders and an order.
//
// Every button, switch, choice and link is pressed, and each does what it says. A
// refusal is never here: those are in tests/mobile/functional/negative.

// The run key; scrolling; signing in; the bank's side; looking at a screen; the
// result block; the way to a screen; the screens.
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
import { backTo, choose, isOpen } from "../../../framework/mobile/look";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import { openFromMore, signedIn } from "../../../framework/mobile/steps";
import { AccountPage } from "../../../framework/mobile/pom/money/AccountPage";
import { CartPage } from "../../../framework/mobile/pom/shop/CartPage";
import { MorePage } from "../../../framework/mobile/pom/shell/MorePage";
import { OrderPage } from "../../../framework/mobile/pom/shop/OrderPage";
import { OrdersPage } from "../../../framework/mobile/pom/shop/OrdersPage";
import { ProductPage } from "../../../framework/mobile/pom/shop/ProductPage";
import { ProductsPage } from "../../../framework/mobile/pom/shop/ProductsPage";

// The screens, found by their testIDs.
const account = new AccountPage();
const products = new ProductsPage();
const product = new ProductPage();
const cart = new CartPage();
const orders = new OrdersPage();
const order = new OrderPage();
const more = new MorePage();

describe("Sanity: the shop in the phone app", () => {
  it("Products: a product's line opens the product", async () => {
    expected("the first line opens its product, and Back returns");
    const [first] = await shopProducts();
    await signedIn("mobile-sanity-products");
    await openFromMore("products");
    await isOpen("Products", products);
    await products.row(first.id).click();
    await isOpen("the product", product);
    await backTo("Products", products);
  });

  it("A product: Add to cart, and Go to the cart", async () => {
    expected(
      "Add to cart says there is 1 item, and the product says 1 is in the cart; Go to the cart opens it with that product",
    );
    // The first one that can be bought now.
    const first = (await shopProducts()).find(
      (p) => p.stock > 0 && p.status === "Available",
    )!;
    fact("product", first.id);
    await signedIn("mobile-sanity-product");
    await openFromMore("products");
    await isOpen("Products", products);
    await (await scrollTo(products.row(first.id))).click();
    await isOpen("the product", product);
    await step("Add to cart", async () => {
      await product.add.click();
      await expect(product.added).toHaveText("In your cart: 1 item.", {
        message: "the app says it is in the cart",
      });
      await expect(product.inCart).toHaveText("1", {
        message: "the product counts one in the cart",
      });
    });
    await step("Go to the cart", async () => {
      await (await scrollTo(product.toCart)).click();
      await isOpen("Cart", cart);
      await expect(cart.line(first.id)).toBeDisplayed({
        message: "the product is in the cart",
      });
    });
  });

  it("Cart: one more, one less, the account, Pay, and Open Products once it is empty", async () => {
    expected(
      "+ makes it 2, - makes it 1; Savings can be chosen; Pay opens the order; the cart is then empty, and Open Products opens Products",
    );
    // A product of the test's own, because paying takes one off its stock.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [, savings] = (await accountsOf(customer)).accounts;
    await deposit(customer, savings.id, 50_000);
    const mine = await ownProduct();
    await putInCart(customer, mine.id);
    await signInOnPhone(customer, uniqueRunKey("mobile-sanity-cart"));
    await openFromMore("cart");
    await isOpen("Cart", cart);
    await step("one more, then one less", async () => {
      await cart.more(mine.id).click();
      await expect(cart.quantity(mine.id)).toHaveText("2", {
        message: "+ adds one",
      });
      await cart.less(mine.id).click();
      await expect(cart.quantity(mine.id)).toHaveText("1", {
        message: "- takes one off",
      });
    });
    await step("pay from Savings; the order opens", async () => {
      await choose("Savings", cart.from(savings.id));
      await (await scrollTo(cart.pay)).click();
      await isOpen("the order", order);
      await expect(order.line(mine.id)).toBeDisplayed({
        message: "the order holds the product",
      });
    });
    await step("the cart is empty; Open Products opens Products", async () => {
      await backTo("More", more);
      await openFromMore("cart");
      await expect(cart.empty).toBeDisplayed({
        message: "paying emptied the cart",
      });
      await cart.toProducts.click();
      await isOpen("Products", products);
    });
  });

  it("Your orders and an order: the line opens it, and All your orders returns", async () => {
    expected(
      "the order's line opens the order, Placed; All your orders opens the list again",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking] = (await accountsOf(customer)).accounts;
    await deposit(customer, checking.id, 50_000);
    const placed = await placeOrder(customer, (await ownProduct()).id);
    await signInOnPhone(customer, uniqueRunKey("mobile-sanity-orders"));
    await openFromMore("orders");
    await isOpen("Your orders", orders);
    await step("the order's line opens the order", async () => {
      await orders.row(placed.id).click();
      await isOpen("the order", order);
      await expect(order.status).toHaveText("Placed", {
        message: "the order says where it is",
      });
    });
    await step("All your orders opens the list", async () => {
      await (await scrollTo(order.toOrders)).click();
      await isOpen("Your orders", orders);
      await expect(orders.row(placed.id)).toBeDisplayed({
        message: "the order is on it",
      });
    });
  });
});
