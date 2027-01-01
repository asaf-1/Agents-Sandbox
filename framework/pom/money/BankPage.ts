// The Bank screen (/app/bank).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class BankPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // More of it.
  readonly transferLink: Locator;

  // A demo account.
  readonly demoNote: Locator;
  readonly demoSignupLink: Locator;

  // The accounts didn't load.
  readonly error: Locator;

  // No accounts yet.
  readonly noAccounts: Locator;

  // The total balance.
  readonly total: Locator;

  // The latest activity across the accounts.
  readonly activityEmpty: Locator;
  readonly activityTable: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allViewLinks: Locator;
  readonly allAccountCards: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("bank-page");
    this.transferLink = page.getByTestId("bank-transfer-link");
    this.demoNote = page.getByTestId("bank-demo-note");
    this.demoSignupLink = page.getByTestId("bank-demo-signup");
    this.error = page.getByTestId("bank-error");
    this.noAccounts = page.getByTestId("bank-no-accounts");
    this.total = page.getByTestId("bank-total");
    this.activityEmpty = page.getByTestId("bank-activity-empty");
    this.activityTable = page.getByTestId("bank-activity");
    this.allViewLinks = page.locator('[data-testid^="account-view-"]');
    this.allAccountCards = page.locator('[data-testid^="bank-account-card-"]');
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/bank${query}`);
  }

  // One card per account.
  accountCard(id: string): Locator {
    return this.page.getByTestId(`bank-account-card-${id}`);
  }

  name(id: string): Locator {
    return this.page.getByTestId(`account-name-${id}`);
  }

  number(id: string): Locator {
    return this.page.getByTestId(`account-number-${id}`);
  }

  balance(id: string): Locator {
    return this.page.getByTestId(`account-balance-${id}`);
  }

  viewLink(id: string): Locator {
    return this.page.getByTestId(`account-view-${id}`);
  }

  accountTransferLink(id: string): Locator {
    return this.page.getByTestId(`account-transfer-${id}`);
  }

  // The latest activity across the accounts.
  activityRow(id: string): Locator {
    return this.page.getByTestId(`activity-row-${id}`);
  }
}
