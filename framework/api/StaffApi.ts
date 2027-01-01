// The bank's API: the staff's own addresses: users, loans, orders, the audit
// log and the books.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class StaffApi extends ApiClient {
  // Every account (Support and Admin).
  listBankUsers(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/admin/users", options);
  }

  // One user's profile and accounts (Support and Admin).
  getBankUser(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/bank/admin/users/${id}`, options);
  }

  // Change a user's role or lock them (Admin).
  updateBankUser(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("patch", `/api/bank/admin/users/${id}`, options);
  }

  // Admin only: freeze or unfreeze any customer's card; the customer is
  // notified.
  adminUpdateCard(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("patch", `/api/bank/admin/cards/${id}`, options);
  }

  // Every loan, waiting ones first (Support and Admin).
  listStaffLoans(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/admin/loans", options);
  }

  // Approve or reject a loan (Admin).
  decideLoan(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("patch", `/api/bank/admin/loans/${id}`, options);
  }

  // Every ticket, open ones first (Support and Admin).
  listSupportInbox(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/admin/support", options);
  }

  // Staff (Support or Admin): every customer's shop orders, newest first.
  listStaffShopOrders(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/admin/shop/orders", options);
  }

  // Staff: one order in full.
  getStaffShopOrder(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/bank/admin/shop/orders/${id}`, options);
  }

  // Admin: move an order to its next step (placed, packed, shipped, delivered);
  // the customer is told.
  moveShopOrder(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("patch", `/api/bank/admin/shop/orders/${id}`, options);
  }

  // Admin: refund an order before delivery; the total goes back with a history
  // row and the stock goes back.
  refundShopOrder(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send(
      "post",
      `/api/bank/admin/shop/orders/${id}/refund`,
      options,
    );
  }

  // Admin: set how many of a product are in stock.
  restockProduct(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("patch", `/api/bank/admin/shop/products/${id}`, options);
  }

  // Admin: the audit log, newest first, a page after a cursor. Every staff
  // action and every money action, through REST or GraphQL; append-only.
  listAuditLog(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/admin/audit", options);
  }

  // Admin: the audit log as a CSV download, with the same filters.
  downloadAuditLog(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/admin/audit.csv", options);
  }

  // Admin: every account's balance against the sum of its history rows.
  checkBooks(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/admin/books", options);
  }
}
