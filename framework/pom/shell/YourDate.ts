// Your date, the clock on the top bar.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class YourDate {
  readonly page: Page;

  // More of it.
  readonly yourDate: Locator;

  // The time now, in UTC.
  readonly time: Locator;

  // The customer's date, and how far ahead of the real date it is.
  readonly clockToday: Locator;
  readonly clockOffset: Locator;

  // +1 day and Back to today, or why a demo account can't move it.
  readonly clockAdvanceButton: Locator;
  readonly clockResetButton: Locator;
  readonly clockNote: Locator;

  // What went wrong, read out by screen readers.
  readonly clockError: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.yourDate = page.getByTestId("your-date");
    this.time = page.getByTestId("your-date-time");
    this.clockToday = page.getByTestId("clock-today");
    this.clockOffset = page.getByTestId("clock-offset");
    this.clockAdvanceButton = page.getByTestId("clock-advance");
    this.clockResetButton = page.getByTestId("clock-reset");
    this.clockNote = page.getByTestId("clock-note");
    this.clockError = page.getByTestId("clock-error");
  }
}
