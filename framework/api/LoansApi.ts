// The bank's API: loans and their quotes.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class LoansApi extends ApiClient {
  // What a loan would cost, month by month.
  loanQuote(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/loans/quote", options);
  }

  // Your loans, newest first.
  listLoans(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/loans", options);
  }

  // Ask for a loan ($1,000 to $1,000,000).
  requestLoan(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/loans", options);
  }

  // One loan and its schedule (yours, or any for staff).
  getLoan(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/bank/loans/${id}`, options);
  }
}
