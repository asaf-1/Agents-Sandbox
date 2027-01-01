// The site's addresses that bank/openapi.json does not list: the back office's
// own sign-in, deleting a back-office user, the API docs page and the contract
// as the server sends it. The names are ours.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class SiteApi extends ApiClient {
  // Sign in to the back office with an email and a password.
  backOfficeLogin(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/login", options);
  }

  // Delete one back-office user.
  deleteUser(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("delete", `/api/users/${id}`, options);
  }

  // The API docs page.
  getDocs(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/docs", options);
  }

  // The contract, as the server sends it.
  getOpenApi(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/openapi.json", options);
  }
}
