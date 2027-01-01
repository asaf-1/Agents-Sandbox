// The bank's API: payees, bill payments, scheduled payments and the customer's
// own clock.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class BillsApi extends ApiClient {
  // Your saved payees.
  listPayees(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/payees", options);
  }

  // Save a payee (up to 20).
  addPayee(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/payees", options);
  }

  // Delete one of your payees.
  deletePayee(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("delete", `/api/bank/payees/${id}`, options);
  }

  // Your latest 20 bill payments.
  listBillPayments(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/bill-payments", options);
  }

  // Pay a bill to one of your payees.
  payBill(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/bill-payments", options);
  }

  // The customer's own today: the real date plus the days they moved it.
  getBankClock(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/clock", options);
  }

  // Move the customer's clock forward by whole days; due scheduled payments
  // run.
  advanceBankClock(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/clock/advance", options);
  }

  // Put the customer's clock back to the real date.
  resetBankClock(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/clock/reset", options);
  }

  // The customer's scheduled payments, active ones first.
  listScheduledPayments(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/scheduled-payments", options);
  }

  // Schedule a bill for a date, once or on a weekly or monthly repeat.
  createScheduledPayment(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/scheduled-payments", options);
  }

  // Cancel an active scheduled payment.
  cancelScheduledPayment(
    id: string,
    options?: CallOptions,
  ): Promise<APIResponse> {
    return this.send("delete", `/api/bank/scheduled-payments/${id}`, options);
  }
}
