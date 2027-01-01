// The Loan requests screen, for staff (/app/admin/loans).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class LoanRequestsPage {
  readonly page: Page;

  // More of it.
  readonly decisionDialog: Locator;

  // The note (a reason when rejecting), any error, buttons.
  readonly noteInput: Locator;
  readonly decisionError: Locator;
  readonly decisionConfirmButton: Locator;
  readonly decisionCancelButton: Locator;

  // The screen.
  readonly root: Locator;

  // A customer.
  readonly forbidden: Locator;

  // Support can only look.
  readonly readonly: Locator;

  // The filter buttons.
  readonly filter: Locator;

  // Loading, an error, or none.
  readonly empty: Locator;

  // The table.
  readonly table: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.decisionDialog = page.getByTestId("loan-decision-dialog");
    this.noteInput = page.getByTestId("loan-note");
    this.decisionError = page.getByTestId("loan-decision-error");
    this.decisionConfirmButton = page.getByTestId("loan-decision-confirm");
    this.decisionCancelButton = page.getByTestId("loan-decision-cancel");
    this.root = page.getByTestId("loan-requests-page");
    this.forbidden = page.getByTestId("loan-requests-forbidden");
    this.readonly = page.getByTestId("loan-requests-readonly");
    this.filter = page.getByTestId("loan-filter");
    this.empty = page.getByTestId("loan-requests-empty");
    this.table = page.getByTestId("loan-requests-table");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/admin/loans${query}`);
  }

  // The filter buttons.
  filterButton(value: string): Locator {
    return this.page.getByTestId(`loan-filter-${value}`);
  }

  // The table.
  row(loanId: string): Locator {
    return this.page.getByTestId(`loan-request-row-${loanId}`);
  }

  status(loanId: string): Locator {
    return this.page.getByTestId(`loan-request-status-${loanId}`);
  }

  actionsButton(loanId: string): Locator {
    return this.page.getByTestId(`loan-actions-${loanId}`);
  }

  menu(loanId: string): Locator {
    return this.page.getByTestId(`loan-menu-${loanId}`);
  }

  menuNote(loanId: string): Locator {
    return this.page.getByTestId(`loan-menu-note-${loanId}`);
  }

  approveMenuItem(loanId: string): Locator {
    return this.page.getByTestId(`loan-approve-${loanId}`);
  }

  rejectMenuItem(loanId: string): Locator {
    return this.page.getByTestId(`loan-reject-${loanId}`);
  }
}
