// The Requests screen (/app/bank/requests).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class RequestsPage {
  readonly page: Page;

  // The question, where it goes, the account, any error, buttons.
  readonly payDialog: Locator;
  readonly payFromSelect: Locator;

  // A lost answer says so (the dialog keeps its key, so Pay now again is safe).
  readonly payError: Locator;
  readonly payConfirmButton: Locator;
  readonly payCancelButton: Locator;

  // The screen.
  readonly root: Locator;

  // A demo account.
  readonly demoNote: Locator;
  readonly demoSignupLink: Locator;

  // The form.
  readonly form: Locator;

  // The four fields, with their errors.
  readonly fromInput: Locator;
  readonly fromError: Locator;
  readonly amountInput: Locator;
  readonly amountError: Locator;
  readonly toSelect: Locator;
  readonly memoInput: Locator;

  // Any other error, or a line saying it was sent.
  readonly error: Locator;
  readonly sent: Locator;

  // Send request.
  readonly submitButton: Locator;

  // Asked of you.
  readonly incomingEmpty: Locator;
  readonly incomingTable: Locator;

  // You asked.
  readonly outgoingEmpty: Locator;
  readonly outgoingTable: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allIncomingRows: Locator;
  readonly allOutgoingRows: Locator;
  readonly allPayButtons: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.payDialog = page.getByTestId("request-pay-dialog");
    this.payFromSelect = page.getByTestId("request-pay-from");
    this.payError = page.getByTestId("request-pay-error");
    this.payConfirmButton = page.getByTestId("request-pay-confirm");
    this.payCancelButton = page.getByTestId("request-pay-cancel");
    this.root = page.getByTestId("requests-page");
    this.demoNote = page.getByTestId("requests-demo-note");
    this.demoSignupLink = page.getByTestId("requests-demo-signup");
    this.form = page.getByTestId("request-form");
    this.fromInput = page.getByTestId("request-from");
    this.fromError = page.getByTestId("request-from-error");
    this.amountInput = page.getByTestId("request-amount");
    this.amountError = page.getByTestId("request-amount-error");
    this.toSelect = page.getByTestId("request-to");
    this.memoInput = page.getByTestId("request-memo");
    this.error = page.getByTestId("request-error");
    this.sent = page.getByTestId("request-sent");
    this.submitButton = page.getByTestId("request-submit");
    this.incomingEmpty = page.getByTestId("incoming-empty");
    this.incomingTable = page.getByTestId("incoming-table");
    this.outgoingEmpty = page.getByTestId("outgoing-empty");
    this.outgoingTable = page.getByTestId("outgoing-table");
    this.allIncomingRows = page.locator('[data-testid^="incoming-row-"]');
    this.allOutgoingRows = page.locator('[data-testid^="outgoing-row-"]');
    this.allPayButtons = page.locator('[data-testid^="request-pay-"]');
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/bank/requests${query}`);
  }

  // The Pay button.
  payButton(requestId: string): Locator {
    return this.page.getByTestId(`request-pay-${requestId}`);
  }

  // Asked of you.
  incomingRow(id: string): Locator {
    return this.page.getByTestId(`incoming-row-${id}`);
  }

  incomingStatus(id: string): Locator {
    return this.page.getByTestId(`incoming-status-${id}`);
  }

  declineButton(id: string): Locator {
    return this.page.getByTestId(`request-decline-${id}`);
  }

  // You asked.
  outgoingRow(id: string): Locator {
    return this.page.getByTestId(`outgoing-row-${id}`);
  }

  outgoingStatus(id: string): Locator {
    return this.page.getByTestId(`outgoing-status-${id}`);
  }

  cancelButton(id: string): Locator {
    return this.page.getByTestId(`request-cancel-${id}`);
  }

  // Pay on one request's row, whatever its id.
  payButtonIn(row: Locator): Locator {
    return row.locator('[data-testid^="request-pay-"]');
  }
}
