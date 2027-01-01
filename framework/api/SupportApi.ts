// The bank's API: support tickets.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class SupportApi extends ApiClient {
  // Your support tickets.
  listMyTickets(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/support", options);
  }

  // Write to support, optionally about one of your transactions.
  openTicket(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/support", options);
  }

  // A ticket and its messages (yours, or any for staff).
  getTicket(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/bank/support/${id}`, options);
  }

  // Mark a ticket solved (Support and Admin).
  solveTicket(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("patch", `/api/bank/support/${id}`, options);
  }

  // Reply in a ticket (its customer, or staff).
  replyToTicket(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("post", `/api/bank/support/${id}/messages`, options);
  }
}
