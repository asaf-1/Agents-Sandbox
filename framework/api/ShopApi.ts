// The bank's API: the gear shop: products, the cart, checkout and orders.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class ShopApi extends ApiClient {
  // Every product in the gear shop, with its stock now, and the signed-in
  // customer's loyalty tier.
  listShopProducts(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/shop/products", options);
  }

  // One product, with what the signed-in customer would pay and how many are in
  // their cart.
  getShopProduct(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/bank/shop/products/${id}`, options);
  }

  // The cart, priced at the customer's loyalty tier.
  getCart(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/shop/cart", options);
  }

  // Put a product in the cart, on top of any already there.
  addToCart(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/shop/cart", options);
  }

  // Set how many of a product are in the cart; 0 takes it out.
  setCartQuantity(
    productId: string,
    options?: CallOptions,
  ): Promise<APIResponse> {
    return this.send("patch", `/api/bank/shop/cart/${productId}`, options);
  }

  // Take a product out of the cart.
  removeFromCart(
    productId: string,
    options?: CallOptions,
  ): Promise<APIResponse> {
    return this.send("delete", `/api/bank/shop/cart/${productId}`, options);
  }

  // Pay for the cart from one of the customer's accounts, in one transaction:
  // the money, the stock, the order, its history row and the receipt.
  checkout(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/shop/checkout", options);
  }

  // The customer's shop orders, newest first.
  listMyShopOrders(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/shop/orders", options);
  }

  // One of the customer's orders, with its lines and every step.
  getMyShopOrder(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/bank/shop/orders/${id}`, options);
  }
}
