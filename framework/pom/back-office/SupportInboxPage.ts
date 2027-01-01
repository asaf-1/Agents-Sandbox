// The Support inbox, for staff (/app/admin/support).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class SupportInboxPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // A customer.
  readonly forbidden: Locator;

  // Staff.
  readonly filter: Locator;

  // No tickets for this filter.
  readonly empty: Locator;

  // The tickets table.
  readonly table: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("support-inbox-page");
    this.forbidden = page.getByTestId("support-inbox-forbidden");
    this.filter = page.getByTestId("inbox-filter");
    this.empty = page.getByTestId("inbox-empty");
    this.table = page.getByTestId("inbox-table");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/admin/support${query}`);
  }

  // Staff.
  filterButton(value: string): Locator {
    return this.page.getByTestId(`inbox-filter-${value}`);
  }

  // The tickets table.
  row(ticketId: string): Locator {
    return this.page.getByTestId(`inbox-row-${ticketId}`);
  }

  openLink(ticketId: string): Locator {
    return this.page.getByTestId(`inbox-open-${ticketId}`);
  }

  status(ticketId: string): Locator {
    return this.page.getByTestId(`inbox-status-${ticketId}`);
  }
}
