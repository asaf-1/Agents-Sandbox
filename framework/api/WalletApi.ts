// The bank's API: sending and swapping coins.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class WalletApi extends ApiClient {
  // Your address for every coin, and what you have sent and swapped.
  getWallet(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/wallet", options);
  }

  // What a send would cost, before committing to it.
  previewSend(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/wallet/send/preview", options);
  }

  // Send coin to another customer's address.
  sendCoin(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/wallet/send", options);
  }

  // What a swap would give, before committing to it.
  previewSwap(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/wallet/swap/preview", options);
  }

  // Swap one coin straight into another.
  swapCoin(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/wallet/swap", options);
  }
}
