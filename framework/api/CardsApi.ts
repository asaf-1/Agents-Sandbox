// The bank's API: cards and their purchases.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class CardsApi extends ApiClient {
  // The customer's cards, one per account, with today's spending.
  listCards(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/cards", options);
  }

  // Issue a card for one of the customer's accounts.
  createCard(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/cards", options);
  }

  // Freeze or unfreeze the card, or change its daily limit.
  updateCard(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("patch", `/api/bank/cards/${id}`, options);
  }

  // The full number, expiry and CVV, shown on request.
  cardDetails(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/bank/cards/${id}/details`, options);
  }

  // The card's purchases, approved and declined, newest first.
  listCardCharges(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/bank/cards/${id}/charges`, options);
  }

  // Pay a simulated merchant with the card; approved or declined with a reason.
  chargeCard(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("post", `/api/bank/cards/${id}/charges`, options);
  }
}
