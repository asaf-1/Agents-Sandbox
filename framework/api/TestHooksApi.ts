// The addresses that exist only for tests: planted faults for one run key, a
// back-office session by role, a product of a test's own, and closing the
// database of a test's own bank. They are not in bank/openapi.json, so the
// names are ours.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class TestHooksApi extends ApiClient {
  // Turn planted faults on for one run key.
  armFlags(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/test/flags", options);
  }

  // Turn off what one run key armed. Only that run key's, never everyone's.
  clearFlags(runKey: string): Promise<APIResponse> {
    return this.send("delete", "/api/test/flags", {
      query: `?runKey=${encodeURIComponent(runKey)}`,
    });
  }

  // Sign in to the back office as a role (Admin, Editor or Viewer).
  setSession(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/test/set-session", options);
  }

  // Make a product of the test's own, never in the shop's lists.
  createTestProduct(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/test/products", options);
  }

  // Close the database of a bank started with BANK_TEST_HOOKS=true.
  closeDatabase(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/test/close-database", options);
  }
}
