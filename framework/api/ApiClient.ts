// What every part of the bank's API shares: who is calling, and how a call is
// sent. A call gives back the bank's answer as it is, refusals too, so a test
// decides what it expects.

// Playwright's types for a request context and an answer.
import type { APIRequestContext, APIResponse } from "@playwright/test";

// Playwright's own options (data, headers...), and a query such as "?runKey=...".
export type CallOptions = NonNullable<
  Parameters<APIRequestContext["post"]>[1]
> & { query?: string };

export abstract class ApiClient {
  // The caller: a request context with that person's sign-in, or nobody's.
  constructor(protected readonly request: APIRequestContext) {}

  // Sends one call.
  protected send(
    verb: "get" | "post" | "put" | "patch" | "delete",
    path: string,
    { query = "", ...options }: CallOptions = {},
  ): Promise<APIResponse> {
    return this.request[verb](`${path}${query}`, options);
  }
}
