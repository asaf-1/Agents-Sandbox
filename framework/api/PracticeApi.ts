// The bank's API: practice mode, its progress and the planted faults.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class PracticeApi extends ApiClient {
  // Whether practice mode is on, which bugs are armed, and the catalogue of
  // planted bugs.
  getPractice(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/practice", options);
  }

  // Turn practice mode on or off for this caller, or arm a pick of bugs.
  setPractice(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/practice", options);
  }

  // Read resolved drift flags for a runKey.
  getFlags(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/test/flags", options);
  }

  // The planted faults this customer has marked found on the Practice page.
  getPracticeProgress(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/practice/progress", options);
  }

  // Clear every mark, for Start over.
  clearPracticeProgress(options?: CallOptions): Promise<APIResponse> {
    return this.send("delete", "/api/bank/practice/progress", options);
  }

  // Mark one planted fault found; marking it again keeps the first time.
  markPracticeFound(flag: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("put", `/api/bank/practice/progress/${flag}`, options);
  }

  // Take the mark off one planted fault; taking it off twice is harmless.
  unmarkPracticeFound(
    flag: string,
    options?: CallOptions,
  ): Promise<APIResponse> {
    return this.send("delete", `/api/bank/practice/progress/${flag}`, options);
  }
}
