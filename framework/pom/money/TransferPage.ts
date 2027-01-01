// The Transfer screen (/app/bank/transfer).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class TransferPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // A demo account.
  readonly demoNote: Locator;
  readonly demoSignupLink: Locator;

  // No accounts yet.
  readonly noAccounts: Locator;

  // Step 1, the form.
  readonly form: Locator;

  // From, with each account's balance.
  readonly fromSelect: Locator;

  // To.
  readonly toOwnButton: Locator;
  readonly toOtherButton: Locator;

  // The account to send to, or the number typed.
  readonly toAccountSelect: Locator;
  readonly toAccountError: Locator;
  readonly toNumberInput: Locator;
  readonly toNumberError: Locator;

  // The amount, its error, and what is available.
  readonly amountInput: Locator;
  readonly amountError: Locator;

  // The memo, with its error.
  readonly memoInput: Locator;
  readonly memoError: Locator;

  // Review transfer, and Cancel.
  readonly reviewButton: Locator;

  // Step 2, the check.
  readonly summary: Locator;
  readonly summaryFrom: Locator;
  readonly summaryTo: Locator;
  readonly summaryAmount: Locator;
  readonly summaryMemo: Locator;

  // The server's answer, when it refuses.
  readonly error: Locator;
  readonly confirmButton: Locator;
  readonly backButton: Locator;

  // Step 3, the receipt.
  readonly receipt: Locator;
  readonly receiptReplayed: Locator;
  readonly receiptAmount: Locator;
  readonly receiptTo: Locator;
  readonly receiptFromBalance: Locator;
  readonly receiptId: Locator;
  readonly doneLink: Locator;
  readonly againButton: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("transfer-page");
    this.demoNote = page.getByTestId("transfer-demo-note");
    this.demoSignupLink = page.getByTestId("transfer-demo-signup");
    this.noAccounts = page.getByTestId("transfer-no-accounts");
    this.form = page.getByTestId("transfer-form");
    this.fromSelect = page.getByTestId("transfer-from");
    this.toOwnButton = page.getByTestId("transfer-to-own");
    this.toOtherButton = page.getByTestId("transfer-to-other");
    this.toAccountSelect = page.getByTestId("transfer-to-account");
    this.toAccountError = page.getByTestId("transfer-to-account-error");
    this.toNumberInput = page.getByTestId("transfer-to-number");
    this.toNumberError = page.getByTestId("transfer-to-number-error");
    this.amountInput = page.getByTestId("transfer-amount");
    this.amountError = page.getByTestId("transfer-amount-error");
    this.memoInput = page.getByTestId("transfer-memo");
    this.memoError = page.getByTestId("transfer-memo-error");
    this.reviewButton = page.getByTestId("transfer-review");
    this.summary = page.getByTestId("transfer-summary");
    this.summaryFrom = page.getByTestId("summary-from");
    this.summaryTo = page.getByTestId("summary-to");
    this.summaryAmount = page.getByTestId("summary-amount");
    this.summaryMemo = page.getByTestId("summary-memo");
    this.error = page.getByTestId("transfer-error");
    this.confirmButton = page.getByTestId("transfer-confirm");
    this.backButton = page.getByTestId("transfer-back");
    this.receipt = page.getByTestId("transfer-receipt");
    this.receiptReplayed = page.getByTestId("receipt-replayed");
    this.receiptAmount = page.getByTestId("receipt-amount");
    this.receiptTo = page.getByTestId("receipt-to");
    this.receiptFromBalance = page.getByTestId("receipt-from-balance");
    this.receiptId = page.getByTestId("receipt-id");
    this.doneLink = page.getByTestId("transfer-done");
    this.againButton = page.getByTestId("transfer-again");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/bank/transfer${query}`);
  }

  // Fills in a transfer to one of the customer's own accounts.
  async fillToOwnAccount(
    accountId: string,
    amount: string,
    memo = "",
  ): Promise<void> {
    await this.toOwnButton.click();
    await this.toAccountSelect.selectOption(accountId);
    await this.amountInput.fill(amount);
    await this.memoInput.fill(memo);
  }

  // Fills in a transfer to another customer's account number.
  async fillToNumber(
    accountNumber: string,
    amount: string,
    memo = "",
  ): Promise<void> {
    await this.toOtherButton.click();
    await this.toNumberInput.fill(accountNumber);
    await this.amountInput.fill(amount);
    await this.memoInput.fill(memo);
  }
}
