// The bank's API: GraphQL.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class GraphqlApi extends ApiClient {
  // The GraphQL API over the same accounts, money and rules.
  bankGraphql(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/graphql", options);
  }
}
