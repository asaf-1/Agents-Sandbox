// What a screen shows when it breaks.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class ErrorScreen {
  readonly page: Page;

  // More of it.
  readonly error: Locator;

  // What went wrong, and the two buttons.
  readonly message: Locator;
  readonly reloadButton: Locator;
  readonly homeLink: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.error = page.getByTestId("app-error");
    this.message = page.getByTestId("app-error-message");
    this.reloadButton = page.getByTestId("app-error-reload");
    this.homeLink = page.getByTestId("app-error-home");
  }
}
