// The bank's API: whether the bank is up.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class HealthApi extends ApiClient {
  // Which database the bank runs on.
  getBankStatus(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/status", options);
  }

  // The bank is running.
  getBankLive(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/health/live", options);
  }

  // The bank can serve money.
  getBankReady(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/health/ready", options);
  }
}
