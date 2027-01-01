// The bank's API: the market, trades, the portfolio, orders and price alerts.
// One class, shared by every test that calls it. The names are the ones in
// bank/openapi.json.

// Playwright's type for an answer.
import type { APIResponse } from "@playwright/test";
// How a call is sent.
import { ApiClient, type CallOptions } from "./ApiClient";

export class ExchangeApi extends ApiClient {
  // Price a buy or a sell; the price holds for 15 seconds.
  quoteTrade(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/trades/quote", options);
  }

  // Your filled trades, newest first.
  listTrades(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/trades", options);
  }

  // Act on a quote: money and coin both move.
  makeTrade(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/trades", options);
  }

  // What you hold, what it is worth now, and your profit or loss.
  getPortfolio(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/portfolio", options);
  }

  // Your own market: every coin and your price for it.
  getMarket(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/market", options);
  }

  // One coin on your own price line, with a chart.
  getCoin(symbol: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("get", `/api/bank/market/${symbol}`, options);
  }

  // The customer's limit orders, open ones first; checks them against the
  // current price first.
  listOrders(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/orders", options);
  }

  // Place a limit order: buy at or below a price, or sell at or above it.
  createOrder(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/orders", options);
  }

  // Cancel an open order.
  cancelOrder(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("delete", `/api/bank/orders/${id}`, options);
  }

  // The customer's price alerts, armed ones first.
  listPriceAlerts(options?: CallOptions): Promise<APIResponse> {
    return this.send("get", "/api/bank/alerts", options);
  }

  // Be told once when a coin goes above or below a price.
  createPriceAlert(options?: CallOptions): Promise<APIResponse> {
    return this.send("post", "/api/bank/alerts", options);
  }

  // Cancel an armed alert.
  cancelPriceAlert(id: string, options?: CallOptions): Promise<APIResponse> {
    return this.send("delete", `/api/bank/alerts/${id}`, options);
  }
}
