// The bank's API: accounts, their history, and transfers.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class AccountsApi extends ApiClient {
  // Your accounts and the total balance.
  listMoneyAccounts(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/accounts", options);
  }

  // Open a checking or savings account.
  openMoneyAccount(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/accounts", options);
  }

  // One of your accounts.
  getMoneyAccount(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/bank/accounts/${id}`, options);
  }

  // Add practice money, up to $1,000,000 at a time.
  addFunds(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("post", `/api/bank/accounts/${id}/deposits`, options);
  }

  // An account's history, newest first, 20 to a page.
  listTransactions(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/bank/accounts/${id}/transactions`, options);
  }

  // A CSV statement, oldest first, with a total row.
  downloadStatement(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/bank/accounts/${id}/statement.csv`, options);
  }

  // The latest 8 transactions across your accounts.
  recentActivity(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/activity", options);
  }

  // Send money to another account by its number.
  makeTransfer(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/transfers", options);
  }
}
