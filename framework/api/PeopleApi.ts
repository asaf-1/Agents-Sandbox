// The bank's API: signing up and in, the profile, settings and devices.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class PeopleApi extends ApiClient {
  // Create a customer account and sign in.
  registerBankAccount(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/register", options);
  }

  // Sign in.
  bankLogin(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/login", options);
  }

  // Sign out.
  bankLogout(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/logout", options);
  }

  // The signed-in customer's live sessions, the current one marked.
  listBankSessions(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/sessions", options);
  }

  // Log out everywhere else: end every session except this one.
  endOtherBankSessions(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/sessions/end-others", options);
  }

  // End one of the customer's own sessions; ending the current one also clears
  // the cookie.
  endBankSession(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("delete", `/api/bank/sessions/${id}`, options);
  }

  // The signed-in account, with profile and settings.
  getBankAccount(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/me", options);
  }

  // Change your name or contact details.
  updateBankProfile(options?: CallOptions): Promise<APIResponse> {
    return this.send("patch", "/api/bank/me/profile", options);
  }

  // Replace your settings.
  updateBankSettings(options?: CallOptions): Promise<APIResponse> {
    return this.send("put", "/api/bank/me/settings", options);
  }
}
