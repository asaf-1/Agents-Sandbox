// The bank's API: the demo back office: its orders, products, users and
// session.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class BackOfficeApi extends ApiClient {
  // List orders.
  getOrders(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/orders", options);
  }

  // List the product catalog.
  getProducts(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/products", options);
  }

  // Get one product by SKU.
  getProduct(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/products/${id}`, options);
  }

  // List users.
  getUsers(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/users", options);
  }

  // Create a user (RBAC-gated).
  createUser(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/users", options);
  }

  // Current session state.
  getSession(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/session", options);
  }
}
