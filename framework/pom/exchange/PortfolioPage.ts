// The Portfolio screen (/app/portfolio).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class PortfolioPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // The totals.
  readonly totals: Locator;
  readonly value: Locator;
  readonly cost: Locator;
  readonly unrealised: Locator;
  readonly realised: Locator;

  // Nothing held yet.
  readonly empty: Locator;

  // One row per coin held, linking to its page.
  readonly list: Locator;

  // Every trade.
  readonly tradesEmpty: Locator;
  readonly tradesTable: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("portfolio-page");
    this.totals = page.getByTestId("portfolio-totals");
    this.value = page.getByTestId("portfolio-value");
    this.cost = page.getByTestId("portfolio-cost");
    this.unrealised = page.getByTestId("portfolio-unrealised");
    this.realised = page.getByTestId("portfolio-realised");
    this.empty = page.getByTestId("portfolio-empty");
    this.list = page.getByTestId("portfolio-list");
    this.tradesEmpty = page.getByTestId("trades-empty");
    this.tradesTable = page.getByTestId("trades-table");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/portfolio${query}`);
  }

  // One row per coin held, linking to its page.
  position(symbol: string): Locator {
    return this.page.getByTestId(`position-${symbol}`);
  }

  positionLink(symbol: string): Locator {
    return this.page.getByTestId(`position-link-${symbol}`);
  }

  positionValue(symbol: string): Locator {
    return this.page.getByTestId(`position-value-${symbol}`);
  }

  positionChange(symbol: string): Locator {
    return this.page.getByTestId(`position-change-${symbol}`);
  }

  // Every trade.
  tradeRow(tradeId: string): Locator {
    return this.page.getByTestId(`trade-row-${tradeId}`);
  }

  // How much of a coin is held, like "0.008 BTC", without its moving value.
  quantity(symbol: string): Locator {
    return this.position(symbol).locator("strong").first();
  }
}
