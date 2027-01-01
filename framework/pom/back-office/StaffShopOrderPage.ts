// One shop order's screen, for staff (/app/admin/shop-orders/:id).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class StaffShopOrderPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // More of it.
  readonly backLink: Locator;

  // Signed out, or a customer.
  readonly forbidden: Locator;

  // The actions, or why there are none, then the order.
  readonly note: Locator;
  readonly actions: Locator;
  readonly advanceButton: Locator;
  readonly refundButton: Locator;

  // The confirm dialog, while one is open.
  readonly dialog: Locator;
  readonly error: Locator;
  readonly confirmButton: Locator;
  readonly cancelButton: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("staff-shop-order-page");
    this.backLink = page.getByTestId("staff-shop-order-back");
    this.forbidden = page.getByTestId("staff-shop-order-forbidden");
    this.note = page.getByTestId("staff-shop-order-note");
    this.actions = page.getByTestId("staff-shop-order-actions");
    this.advanceButton = page.getByTestId("staff-shop-order-advance");
    this.refundButton = page.getByTestId("staff-shop-order-refund");
    this.dialog = page.getByTestId("staff-shop-order-dialog");
    this.error = page.getByTestId("staff-shop-order-error");
    this.confirmButton = page.getByTestId("staff-shop-order-confirm");
    this.cancelButton = page.getByTestId("staff-shop-order-cancel");
  }

  // Opens the screen of one id, with a query such as "?runKey=..." when given.
  async goto(id: string, query = ""): Promise<void> {
    await this.page.goto(`/app/admin/shop-orders/${id}${query}`);
  }
}
