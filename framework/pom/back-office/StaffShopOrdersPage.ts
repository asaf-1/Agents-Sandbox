// The Shop orders screen, for staff (/app/admin/shop-orders).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class StaffShopOrdersPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // A customer.
  readonly forbidden: Locator;

  // Staff.
  readonly readonly: Locator;
  readonly filter: Locator;

  // Loading, an error, or none.
  readonly empty: Locator;

  // The orders.
  readonly table: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("staff-shop-orders-page");
    this.forbidden = page.getByTestId("staff-shop-orders-forbidden");
    this.readonly = page.getByTestId("staff-shop-orders-readonly");
    this.filter = page.getByTestId("staff-shop-filter");
    this.empty = page.getByTestId("staff-shop-orders-empty");
    this.table = page.getByTestId("staff-shop-orders-table");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/admin/shop-orders${query}`);
  }

  // Staff.
  filterButton(value: string): Locator {
    return this.page.getByTestId(`staff-shop-filter-${value}`);
  }

  // The orders.
  row(orderId: string): Locator {
    return this.page.getByTestId(`staff-shop-order-row-${orderId}`);
  }

  link(orderId: string): Locator {
    return this.page.getByTestId(`staff-shop-order-link-${orderId}`);
  }

  status(orderId: string): Locator {
    return this.page.getByTestId(`staff-shop-order-status-${orderId}`);
  }
}
