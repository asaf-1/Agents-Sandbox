// The app's Your orders screen, for the phone tests (OrdersScreen in
// mobile/src/screens/ShopScreens.tsx).

export class OrdersPage {
  // The whole screen, why it didn't load, when it didn't, no orders yet, and one
  // order's line.
  get page() {
    return $("id=shop-orders-page");
  }
  get problem() {
    return $("id=shop-orders-error");
  }
  get empty() {
    return $("id=shop-orders-empty");
  }
  row(orderId: string) {
    return $(`id=shop-order-row-${orderId}`);
  }
}
