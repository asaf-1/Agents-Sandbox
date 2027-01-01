// The Cart screen (/app/shop/cart).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class CartPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // Loading, an error, or empty.
  readonly empty: Locator;

  // The lines, the money, and Pay.
  readonly linesTable: Locator;

  // One less, how many, one more.
  readonly changeError: Locator;

  // The money and Pay.
  readonly summary: Locator;
  readonly items: Locator;
  readonly subtotal: Locator;
  readonly discount: Locator;
  readonly total: Locator;
  readonly nextTier: Locator;

  // The account to pay from, then Pay.
  readonly accountSelect: Locator;
  readonly demo: Locator;
  readonly blocked: Locator;
  readonly payButton: Locator;
  readonly payError: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("cart-page");
    this.empty = page.getByTestId("cart-empty");
    this.linesTable = page.getByTestId("cart-lines");
    this.changeError = page.getByTestId("cart-change-error");
    this.summary = page.getByTestId("cart-summary");
    this.items = page.getByTestId("cart-items");
    this.subtotal = page.getByTestId("cart-subtotal");
    this.discount = page.getByTestId("cart-discount");
    this.total = page.getByTestId("cart-total");
    this.nextTier = page.getByTestId("cart-next-tier");
    this.accountSelect = page.getByTestId("cart-account");
    this.demo = page.getByTestId("cart-demo");
    this.blocked = page.getByTestId("cart-blocked");
    this.payButton = page.getByTestId("cart-pay");
    this.payError = page.getByTestId("cart-pay-error");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/shop/cart${query}`);
  }

  // The lines, the money, and Pay.
  line(productId: string): Locator {
    return this.page.getByTestId(`cart-line-${productId}`);
  }

  // One less, how many, one more.
  lessButton(productId: string): Locator {
    return this.page.getByTestId(`cart-less-${productId}`);
  }

  qty(productId: string): Locator {
    return this.page.getByTestId(`cart-qty-${productId}`);
  }

  moreButton(productId: string): Locator {
    return this.page.getByTestId(`cart-more-${productId}`);
  }

  removeButton(productId: string): Locator {
    return this.page.getByTestId(`cart-remove-${productId}`);
  }
}
