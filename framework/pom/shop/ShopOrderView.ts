// The order itself, as both the customer's and the staff's order screens show
// it.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class ShopOrderView {
  readonly page: Page;

  // More of it.
  readonly shopOrder: Locator;

  // The summary.
  readonly number: Locator;
  readonly status: Locator;

  // The customer, only for staff.
  readonly customer: Locator;
  readonly account: Locator;
  readonly subtotal: Locator;
  readonly discount: Locator;
  readonly total: Locator;

  // What went back, once something has.
  readonly refunded: Locator;

  // What it holds, and the steps it took.
  readonly linesTable: Locator;

  // Every step, oldest first, with who took it.
  readonly events: Locator;
  readonly event: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.shopOrder = page.getByTestId("shop-order");
    this.number = page.getByTestId("shop-order-number");
    this.status = page.getByTestId("shop-order-status");
    this.customer = page.getByTestId("shop-order-customer");
    this.account = page.getByTestId("shop-order-account");
    this.subtotal = page.getByTestId("shop-order-subtotal");
    this.discount = page.getByTestId("shop-order-discount");
    this.total = page.getByTestId("shop-order-total");
    this.refunded = page.getByTestId("shop-order-refunded");
    this.linesTable = page.getByTestId("shop-order-lines");
    this.events = page.getByTestId("shop-order-events");
    this.event = page.getByTestId("shop-order-event");
  }

  // What it holds, and the steps it took.
  line(productId: string): Locator {
    return this.page.getByTestId(`shop-order-line-${productId}`);
  }
}
