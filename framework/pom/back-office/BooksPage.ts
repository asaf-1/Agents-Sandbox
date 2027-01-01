// The Books screen, for Admins (/app/admin/books).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class BooksPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // More of it.
  readonly recheckButton: Locator;

  // Signed out, or not an Admin.
  readonly forbidden: Locator;

  // The verdict and the totals.
  readonly summary: Locator;
  readonly verdict: Locator;
  readonly balances: Locator;
  readonly lines: Locator;
  readonly difference: Locator;
  readonly sample: Locator;

  // Every account where the two disagree.
  readonly outOfBalanceTable: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("books-page");
    this.recheckButton = page.getByTestId("books-recheck");
    this.forbidden = page.getByTestId("books-forbidden");
    this.summary = page.getByTestId("books-summary");
    this.verdict = page.getByTestId("books-verdict");
    this.balances = page.getByTestId("books-balances");
    this.lines = page.getByTestId("books-lines");
    this.difference = page.getByTestId("books-difference");
    this.sample = page.getByTestId("books-sample");
    this.outOfBalanceTable = page.getByTestId("books-out-of-balance");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/admin/books${query}`);
  }

  // Every account where the two disagree.
  row(accountNumber: string): Locator {
    return this.page.getByTestId(`books-row-${accountNumber}`);
  }
}
