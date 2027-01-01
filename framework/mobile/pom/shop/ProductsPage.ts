// The app's Products screen, for the phone tests (ProductsScreen in
// mobile/src/screens/ShopScreens.tsx).

export class ProductsPage {
  // The whole screen, why it didn't load, when it didn't, and one product's line.
  get page() {
    return $("id=products-page");
  }
  get problem() {
    return $("id=products-error");
  }
  row(productId: string) {
    return $(`id=product-row-${productId}`);
  }
}
