// The bank's API: Insights.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class InsightsApi extends ApiClient {
  // This month's spending by type against last month's, money in and out, and
  // the top payees.
  getInsights(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/insights", options);
  }
}
