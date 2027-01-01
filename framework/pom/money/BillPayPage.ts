// The Bill pay screen (/app/bank/bills).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class BillPayPage {
  readonly page: Page;

  // The title, and the customer's date with a link to move it.
  readonly schedToday: Locator;

  // The form, or a note to save a payee first.
  readonly schedCard: Locator;
  readonly schedNeedsPayee: Locator;
  readonly schedForm: Locator;

  // From, to, amount, first date, repeat and memo.
  readonly schedFromSelect: Locator;
  readonly schedPayeeSelect: Locator;
  readonly schedPayeeError: Locator;
  readonly schedAmountInput: Locator;
  readonly schedAmountError: Locator;
  readonly schedDateInput: Locator;
  readonly schedDateError: Locator;
  readonly schedRepeatSelect: Locator;
  readonly schedMemoInput: Locator;
  readonly schedMemoError: Locator;

  // Any other error, then Schedule payment.
  readonly schedError: Locator;
  readonly schedAddButton: Locator;

  // Nothing scheduled.
  readonly schedEmpty: Locator;

  // The schedule.
  readonly schedTable: Locator;
  readonly payeeDeleteDialog: Locator;

  // What went wrong.
  readonly payeeDeleteError: Locator;

  // Delete payee, and Cancel.
  readonly payeeDeleteConfirmButton: Locator;
  readonly payeeDeleteCancelButton: Locator;
  readonly payeeForm: Locator;

  // The name, with its error.
  readonly payeeNameInput: Locator;
  readonly payeeNameError: Locator;

  // The reference, with its error.
  readonly payeeReferenceInput: Locator;
  readonly payeeReferenceError: Locator;

  // Any other error, then Save payee.
  readonly payeeError: Locator;
  readonly payeeAddButton: Locator;

  // The screen.
  readonly root: Locator;

  // A demo account.
  readonly billsDemoNote: Locator;
  readonly billsDemoSignupLink: Locator;

  // Payees.
  readonly payeesCard: Locator;
  readonly payeesEmpty: Locator;
  readonly payeesList: Locator;

  // Paying a bill.
  readonly payCard: Locator;

  // Can't pay.
  readonly payNeedsPayee: Locator;

  // Step 1, the form.
  readonly payForm: Locator;

  // The account to pay from.
  readonly payFromSelect: Locator;

  // The payee, with its error.
  readonly payPayeeSelect: Locator;
  readonly payPayeeError: Locator;

  // The amount, with its error.
  readonly payAmountInput: Locator;
  readonly payAmountError: Locator;

  // The memo.
  readonly payMemoInput: Locator;
  readonly payReviewButton: Locator;

  // Step 2, the check.
  readonly paySummary: Locator;
  readonly paySummaryPayee: Locator;
  readonly paySummaryAmount: Locator;

  // The server's answer, when it refuses.
  readonly payError: Locator;
  readonly payConfirmButton: Locator;
  readonly payBackButton: Locator;

  // Step 3, the receipt.
  readonly payReceipt: Locator;
  readonly payReceiptAmount: Locator;
  readonly payReceiptBalance: Locator;
  readonly payAgainButton: Locator;

  // The bills paid so far.
  readonly paymentsEmpty: Locator;
  readonly paymentsTable: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allPayeeDeleteButtons: Locator;
  readonly allPayeeRows: Locator;
  readonly allPaymentRows: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.schedToday = page.getByTestId("sched-today");
    this.schedCard = page.getByTestId("sched-card");
    this.schedNeedsPayee = page.getByTestId("sched-needs-payee");
    this.schedForm = page.getByTestId("sched-form");
    this.schedFromSelect = page.getByTestId("sched-from");
    this.schedPayeeSelect = page.getByTestId("sched-payee");
    this.schedPayeeError = page.getByTestId("sched-payee-error");
    this.schedAmountInput = page.getByTestId("sched-amount");
    this.schedAmountError = page.getByTestId("sched-amount-error");
    this.schedDateInput = page.getByTestId("sched-date");
    this.schedDateError = page.getByTestId("sched-date-error");
    this.schedRepeatSelect = page.getByTestId("sched-repeat");
    this.schedMemoInput = page.getByTestId("sched-memo");
    this.schedMemoError = page.getByTestId("sched-memo-error");
    this.schedError = page.getByTestId("sched-error");
    this.schedAddButton = page.getByTestId("sched-add");
    this.schedEmpty = page.getByTestId("sched-empty");
    this.schedTable = page.getByTestId("sched-table");
    this.payeeDeleteDialog = page.getByTestId("payee-delete-dialog");
    this.payeeDeleteError = page.getByTestId("payee-delete-error");
    this.payeeDeleteConfirmButton = page.getByTestId("payee-delete-confirm");
    this.payeeDeleteCancelButton = page.getByTestId("payee-delete-cancel");
    this.payeeForm = page.getByTestId("payee-form");
    this.payeeNameInput = page.getByTestId("payee-name");
    this.payeeNameError = page.getByTestId("payee-name-error");
    this.payeeReferenceInput = page.getByTestId("payee-reference");
    this.payeeReferenceError = page.getByTestId("payee-reference-error");
    this.payeeError = page.getByTestId("payee-error");
    this.payeeAddButton = page.getByTestId("payee-add");
    this.root = page.getByTestId("bills-page");
    this.billsDemoNote = page.getByTestId("bills-demo-note");
    this.billsDemoSignupLink = page.getByTestId("bills-demo-signup");
    this.payeesCard = page.getByTestId("payees-card");
    this.payeesEmpty = page.getByTestId("payees-empty");
    this.payeesList = page.getByTestId("payees-list");
    this.payCard = page.getByTestId("pay-card");
    this.payNeedsPayee = page.getByTestId("pay-needs-payee");
    this.payForm = page.getByTestId("pay-form");
    this.payFromSelect = page.getByTestId("pay-from");
    this.payPayeeSelect = page.getByTestId("pay-payee");
    this.payPayeeError = page.getByTestId("pay-payee-error");
    this.payAmountInput = page.getByTestId("pay-amount");
    this.payAmountError = page.getByTestId("pay-amount-error");
    this.payMemoInput = page.getByTestId("pay-memo");
    this.payReviewButton = page.getByTestId("pay-review");
    this.paySummary = page.getByTestId("pay-summary");
    this.paySummaryPayee = page.getByTestId("pay-summary-payee");
    this.paySummaryAmount = page.getByTestId("pay-summary-amount");
    this.payError = page.getByTestId("pay-error");
    this.payConfirmButton = page.getByTestId("pay-confirm");
    this.payBackButton = page.getByTestId("pay-back");
    this.payReceipt = page.getByTestId("pay-receipt");
    this.payReceiptAmount = page.getByTestId("pay-receipt-amount");
    this.payReceiptBalance = page.getByTestId("pay-receipt-balance");
    this.payAgainButton = page.getByTestId("pay-again");
    this.paymentsEmpty = page.getByTestId("payments-empty");
    this.paymentsTable = page.getByTestId("payments-table");
    this.allPayeeDeleteButtons = page.locator('[data-testid^="payee-delete-"]');
    this.allPayeeRows = page.locator('[data-testid^="payee-row-"]');
    this.allPaymentRows = page.locator('[data-testid^="payment-row-"]');
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/bank/bills${query}`);
  }

  // The schedule.
  schedRow(id: string): Locator {
    return this.page.getByTestId(`sched-row-${id}`);
  }

  schedStatus(id: string): Locator {
    return this.page.getByTestId(`sched-status-${id}`);
  }

  schedCancelButton(id: string): Locator {
    return this.page.getByTestId(`sched-cancel-${id}`);
  }

  payeeDeleteButton(payeeId: string): Locator {
    return this.page.getByTestId(`payee-delete-${payeeId}`);
  }

  // Payees.
  payeeRow(payeeId: string): Locator {
    return this.page.getByTestId(`payee-row-${payeeId}`);
  }

  // The bills paid so far.
  paymentRow(id: string): Locator {
    return this.page.getByTestId(`payment-row-${id}`);
  }
}
