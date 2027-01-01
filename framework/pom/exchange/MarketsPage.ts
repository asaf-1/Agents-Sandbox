// The Markets screen (/app/markets).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class MarketsPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // Loading.
  readonly loading: Locator;

  // The error.
  readonly error: Locator;

  // The column names, the coins, and how often they update.
  readonly list: Locator;
  readonly updated: Locator;

  // Every coin's row, and the small line in each.
  readonly coins: Locator;
  readonly sparklines: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("markets-page");
    this.loading = page.getByTestId("markets-loading");
    this.error = page.getByTestId("markets-error");
    this.list = page.getByTestId("market-list");
    this.updated = page.getByTestId("market-updated");
    this.coins = this.list.locator("li");
    this.sparklines = this.list.locator("svg.sparkline");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/markets${query}`);
  }

  // One part, by its id.
  row(symbol: string): Locator {
    return this.page.getByTestId(`market-row-${symbol}`);
  }

  link(symbol: string): Locator {
    return this.page.getByTestId(`market-link-${symbol}`);
  }

  price(symbol: string): Locator {
    return this.page.getByTestId(`market-price-${symbol}`);
  }

  change(symbol: string): Locator {
    return this.page.getByTestId(`market-change-${symbol}`);
  }
}
