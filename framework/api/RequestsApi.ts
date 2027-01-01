// The bank's API: asking another customer for money.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class RequestsApi extends ApiClient {
  // Requests asked of you and requests you made.
  listMoneyRequests(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/requests", options);
  }

  // Ask another customer for money.
  askForMoney(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/requests", options);
  }

  // Pay a request asked of you (a real transfer).
  payMoneyRequest(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("post", `/api/bank/requests/${id}/pay`, options);
  }

  // Decline a request asked of you.
  declineMoneyRequest(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("post", `/api/bank/requests/${id}/decline`, options);
  }

  // Cancel a request you made, while it waits.
  cancelMoneyRequest(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("post", `/api/bank/requests/${id}/cancel`, options);
  }
}
