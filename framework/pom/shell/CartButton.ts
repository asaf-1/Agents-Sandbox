// The cart button on the top bar.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class CartButton {
  readonly page: Page;

  // More of it.
  readonly buttonLink: Locator;
  readonly count: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.buttonLink = page.getByTestId("cart-button");
    this.count = page.getByTestId("cart-count");
  }
}
