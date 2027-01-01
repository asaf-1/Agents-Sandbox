// The Page not found screen.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class NotFoundPage {
  readonly page: Page;

  // More of it.
  readonly homeLink: Locator;
  readonly bankLink: Locator;
  readonly practiceLink: Locator;

  // The screen.
  readonly root: Locator;

  // The address that has no page, and the links back.
  readonly path: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.homeLink = page.getByTestId("not-found-home");
    this.bankLink = page.getByTestId("not-found-bank");
    this.practiceLink = page.getByTestId("not-found-practice");
    this.root = page.getByTestId("not-found-page");
    this.path = page.getByTestId("not-found-path");
  }
}
