// One product's screen in the app, for the phone tests (ProductScreen in
// mobile/src/screens/ShopScreens.tsx).

export class ProductPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=product-page");
  }
  get problem() {
    return $("id=product-error");
  }

  // The customer's price, the stock, and how many are in their cart.
  get price() {
    return $("id=product-your-price");
  }
  get stock() {
    return $("id=product-stock");
  }
  get inCart() {
    return $("id=product-in-cart");
  }

  // Add to cart, what the app says then, and the way to the cart.
  get add() {
    return $("id=buy-add");
  }
  get added() {
    return $("id=product-added");
  }
  get addProblem() {
    return $("id=product-add-error");
  }
  get toCart() {
    return $("id=product-to-cart");
  }
}
