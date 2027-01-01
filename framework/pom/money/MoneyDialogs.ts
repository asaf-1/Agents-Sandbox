// The Add funds and Open account dialogs.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class MoneyDialogs {
  readonly page: Page;

  // The backdrop and the dialog.
  readonly addFundsDialog: Locator;

  // The form.
  readonly addFundsForm: Locator;
  readonly addFundsAmountInput: Locator;
  readonly addFundsAmountError: Locator;

  // A server error that isn't about the amount.
  readonly addFundsError: Locator;

  // Add funds (locked while adding) and Cancel.
  readonly addFundsSubmitButton: Locator;
  readonly addFundsCancelButton: Locator;
  readonly bankOpenAccountButton: Locator;

  // The backdrop and the dialog.
  readonly accountDialog: Locator;

  // The form.
  readonly accountForm: Locator;

  // The type.
  readonly accountKindSelect: Locator;

  // The name, with its error.
  readonly accountNameInput: Locator;
  readonly accountNameError: Locator;

  // The starting amount, with its error.
  readonly accountAmountInput: Locator;
  readonly accountAmountError: Locator;

  // A server error that isn't about a field.
  readonly accountError: Locator;

  // Open account (locked while opening) and Cancel.
  readonly accountSubmitButton: Locator;
  readonly accountCancelButton: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allAccountAddFundsButtons: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.addFundsDialog = page.getByTestId("add-funds-dialog");
    this.addFundsForm = page.getByTestId("add-funds-form");
    this.addFundsAmountInput = page.getByTestId("add-funds-amount");
    this.addFundsAmountError = page.getByTestId("add-funds-amount-error");
    this.addFundsError = page.getByTestId("add-funds-error");
    this.addFundsSubmitButton = page.getByTestId("add-funds-submit");
    this.addFundsCancelButton = page.getByTestId("add-funds-cancel");
    this.bankOpenAccountButton = page.getByTestId("bank-open-account");
    this.accountDialog = page.getByTestId("open-account-dialog");
    this.accountForm = page.getByTestId("open-account-form");
    this.accountKindSelect = page.getByTestId("open-account-kind");
    this.accountNameInput = page.getByTestId("open-account-name");
    this.accountNameError = page.getByTestId("open-account-name-error");
    this.accountAmountInput = page.getByTestId("open-account-amount");
    this.accountAmountError = page.getByTestId("open-account-amount-error");
    this.accountError = page.getByTestId("open-account-error");
    this.accountSubmitButton = page.getByTestId("open-account-submit");
    this.accountCancelButton = page.getByTestId("open-account-cancel");
    this.allAccountAddFundsButtons = page.locator(
      '[data-testid^="account-add-funds-"]',
    );
  }

  // One part, by its id.
  accountAddFundsButton(accountId: string): Locator {
    return this.page.getByTestId(`account-add-funds-${accountId}`);
  }

  // Quick picks fill in the amount.
  addFundsQuickButton(id: string): Locator {
    return this.page.getByTestId(`add-funds-quick-${id}`);
  }
}
