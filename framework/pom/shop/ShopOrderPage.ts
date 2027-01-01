// One order's screen, for its customer (/app/shop/orders/:id).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class ShopOrderPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // More of it.
  readonly backLink: Locator;

  // Loading, an error, or the order.
  readonly error: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("shop-order-page");
    this.backLink = page.getByTestId("shop-order-back");
    this.error = page.getByTestId("shop-order-error");
  }

  // Opens the screen of one id, with a query such as "?runKey=..." when given.
  async goto(id: string, query = ""): Promise<void> {
    await this.page.goto(`/app/shop/orders/${id}${query}`);
  }
}
