// The bank's API: API keys.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class KeysApi extends ApiClient {
  // The customer's API keys, active ones first; never the tokens.
  listApiKeys(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/keys", options);
  }

  // Make a key with a name and a scope; the token is in this answer and nowhere
  // else.
  createApiKey(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/keys", options);
  }

  // Revoke a key; requests made with it answer 401 from then on.
  revokeApiKey(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("delete", `/api/bank/keys/${id}`, options);
  }
}
