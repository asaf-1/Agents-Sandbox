// One coin's screen, with its chart and its Buy and Sell panel
// (/app/markets/:id).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class CoinPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // More of it.
  readonly coinBackLink: Locator;

  // Not a coin.
  readonly coinError: Locator;

  // The price now, and its move over the range.
  readonly coinPrice: Locator;
  readonly coinChange: Locator;

  // The range buttons.
  readonly coinRanges: Locator;

  // The range's high and low.
  readonly coinStats: Locator;
  readonly coinHigh: Locator;
  readonly coinLow: Locator;

  // More of it.
  readonly coinChart: Locator;
  readonly panel: Locator;
  readonly signInLink: Locator;

  // Selling.
  readonly holding: Locator;

  // The amount.
  readonly amountInput: Locator;

  // The account to pay from or into, with its balance.
  readonly accountSelect: Locator;

  // Get a price, until there is one.
  readonly quoteButton: Locator;

  // The price held.
  readonly quoteBox: Locator;
  readonly quotePrice: Locator;
  readonly quoteAmount: Locator;
  readonly quoteFee: Locator;
  readonly quoteTotal: Locator;
  readonly countdown: Locator;
  readonly confirmButton: Locator;

  // What went wrong.
  readonly error: Locator;

  // What was done, and a link to the portfolio.
  readonly done: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("coin-page");
    this.coinBackLink = page.getByTestId("coin-back");
    this.coinError = page.getByTestId("coin-error");
    this.coinPrice = page.getByTestId("coin-price");
    this.coinChange = page.getByTestId("coin-change");
    this.coinRanges = page.getByTestId("coin-ranges");
    this.coinStats = page.getByTestId("coin-stats");
    this.coinHigh = page.getByTestId("coin-high");
    this.coinLow = page.getByTestId("coin-low");
    this.coinChart = page.getByTestId("coin-chart");
    this.panel = page.getByTestId("trade-panel");
    this.signInLink = page.getByTestId("trade-sign-in");
    this.holding = page.getByTestId("trade-holding");
    this.amountInput = page.getByTestId("trade-amount");
    this.accountSelect = page.getByTestId("trade-account");
    this.quoteButton = page.getByTestId("trade-quote");
    this.quoteBox = page.getByTestId("trade-quote-box");
    this.quotePrice = page.getByTestId("trade-quote-price");
    this.quoteAmount = page.getByTestId("trade-quote-amount");
    this.quoteFee = page.getByTestId("trade-quote-fee");
    this.quoteTotal = page.getByTestId("trade-quote-total");
    this.countdown = page.getByTestId("trade-countdown");
    this.confirmButton = page.getByTestId("trade-confirm");
    this.error = page.getByTestId("trade-error");
    this.done = page.getByTestId("trade-done");
  }

  // Opens the screen of one id, with a query such as "?runKey=..." when given.
  async goto(id: string, query = ""): Promise<void> {
    await this.page.goto(`/app/markets/${id}${query}`);
  }

  // The range buttons.
  coinRangeButton(option: string): Locator {
    return this.page.getByTestId(`coin-range-${option}`);
  }

  // Buy and Sell.
  sideButton(option: string): Locator {
    return this.page.getByTestId(`trade-side-${option}`);
  }
}
