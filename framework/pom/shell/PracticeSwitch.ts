// The practice mode switch on the top bar.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class PracticeSwitch {
  readonly page: Page;

  // More of it.
  readonly switchButton: Locator;
  readonly switchState: Locator;
  readonly switchError: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.switchButton = page.getByTestId("practice-switch");
    this.switchState = page.getByTestId("practice-switch-state");
    this.switchError = page.getByTestId("practice-switch-error");
  }
}
