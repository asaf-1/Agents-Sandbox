// The app's Cart screen, for the phone tests (CartScreen in
// mobile/src/screens/ShopScreens.tsx).

export class CartPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=cart-page");
  }
  get problem() {
    return $("id=cart-error");
  }

  // Nothing in it, with the way to Products.
  get empty() {
    return $("id=cart-empty");
  }
  get toProducts() {
    return $("id=cart-to-products");
  }

  // One product in it: one less, how many, one more.
  line(productId: string) {
    return $(`id=cart-line-${productId}`);
  }
  less(productId: string) {
    return $(`id=cart-minus-${productId}`);
  }
  quantity(productId: string) {
    return $(`id=cart-qty-${productId}`);
  }
  more(productId: string) {
    return $(`id=cart-plus-${productId}`);
  }

  // The sums, from which account, what is wrong, and Pay.
  get items() {
    return $("id=cart-count");
  }
  get subtotal() {
    return $("id=cart-subtotal");
  }
  get total() {
    return $("id=cart-total");
  }
  from(accountId: string) {
    return $(`id=checkout-from-${accountId}`);
  }
  get payProblem() {
    return $("id=checkout-error");
  }
  get pay() {
    return $("id=checkout-pay");
  }
}
