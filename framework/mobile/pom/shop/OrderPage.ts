// One order's screen in the app, for the phone tests (OrderScreen in
// mobile/src/screens/ShopScreens.tsx).

export class OrderPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=shop-order-page");
  }
  get problem() {
    return $("id=shop-order-error");
  }

  // Where the order is, one thing in it, the total, and the way to every order.
  get status() {
    return $("id=shop-order-status");
  }
  line(productId: string) {
    return $(`id=shop-order-line-${productId}`);
  }
  get total() {
    return $("id=shop-order-total");
  }
  get toOrders() {
    return $("id=shop-order-to-orders");
  }
}
