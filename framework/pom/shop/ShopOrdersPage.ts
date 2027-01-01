// The My orders screen (/app/shop/orders).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class ShopOrdersPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // Loading, an error, or none yet.
  readonly empty: Locator;

  // The orders, newest first.
  readonly table: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allRows: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("shop-orders-page");
    this.empty = page.getByTestId("shop-orders-empty");
    this.table = page.getByTestId("shop-orders-table");
    this.allRows = page.locator('[data-testid^="shop-order-row-"]');
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/shop/orders${query}`);
  }

  // The orders, newest first.
  row(orderId: string): Locator {
    return this.page.getByTestId(`shop-order-row-${orderId}`);
  }

  link(orderId: string): Locator {
    return this.page.getByTestId(`shop-order-link-${orderId}`);
  }
}
