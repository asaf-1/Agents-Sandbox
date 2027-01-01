// The Loans screen (/app/bank/loans).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class LoansPage {
  readonly page: Page;

  // More of it.
  readonly quoteWhy: Locator;
  readonly scheduleDialog: Locator;

  // Loading, then the table.
  readonly scheduleTable: Locator;
  readonly scheduleCloseButton: Locator;

  // The screen.
  readonly root: Locator;

  // A demo account.
  readonly demoNote: Locator;
  readonly demoSignupLink: Locator;

  // The form.
  readonly form: Locator;

  // The amount, with its error.
  readonly amountInput: Locator;
  readonly amountError: Locator;

  // The term.
  readonly termSelect: Locator;

  // The account it is paid into.
  readonly accountSelect: Locator;

  // What it is for.
  readonly purposeInput: Locator;

  // Any other error, or a line saying it was sent.
  readonly error: Locator;
  readonly sent: Locator;

  // Ask for this loan.
  readonly submitButton: Locator;

  // The quote.
  readonly quote: Locator;

  // The limits, in the customer's own currency and format.
  readonly quoteMonthly: Locator;
  readonly quoteApr: Locator;
  readonly quoteInterest: Locator;
  readonly quoteTotal: Locator;
  readonly quoteToggleScheduleButton: Locator;
  readonly quoteSchedule: Locator;

  // The customer's loans, each with its schedule.
  readonly empty: Locator;
  readonly table: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allRows: Locator;
  readonly allScheduleButtons: Locator;
  readonly allScheduleTableRows: Locator;
  readonly allStatuses: Locator;
  readonly allQuoteScheduleRows: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.quoteWhy = page.getByTestId("quote-why");
    this.scheduleDialog = page.getByTestId("loan-schedule-dialog");
    this.scheduleTable = page.getByTestId("loan-schedule-table");
    this.scheduleCloseButton = page.getByTestId("loan-schedule-close");
    this.root = page.getByTestId("loans-page");
    this.demoNote = page.getByTestId("loans-demo-note");
    this.demoSignupLink = page.getByTestId("loans-demo-signup");
    this.form = page.getByTestId("loan-form");
    this.amountInput = page.getByTestId("loan-amount");
    this.amountError = page.getByTestId("loan-amount-error");
    this.termSelect = page.getByTestId("loan-term");
    this.accountSelect = page.getByTestId("loan-account");
    this.purposeInput = page.getByTestId("loan-purpose");
    this.error = page.getByTestId("loan-error");
    this.sent = page.getByTestId("loan-sent");
    this.submitButton = page.getByTestId("loan-submit");
    this.quote = page.getByTestId("loan-quote");
    this.quoteMonthly = page.getByTestId("quote-monthly");
    this.quoteApr = page.getByTestId("quote-apr");
    this.quoteInterest = page.getByTestId("quote-interest");
    this.quoteTotal = page.getByTestId("quote-total");
    this.quoteToggleScheduleButton = page.getByTestId("quote-toggle-schedule");
    this.quoteSchedule = page.getByTestId("quote-schedule");
    this.empty = page.getByTestId("loans-empty");
    this.table = page.getByTestId("loans-table");
    this.allRows = page.locator('[data-testid^="loan-row-"]');
    this.allScheduleButtons = page.locator('[data-testid^="loan-schedule-"]');
    this.allScheduleTableRows = page.locator(
      '[data-testid^="loan-schedule-table-row-"]',
    );
    this.allStatuses = page.locator('[data-testid^="loan-status-"]');
    this.allQuoteScheduleRows = page.locator(
      '[data-testid^="quote-schedule-row-"]',
    );
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/bank/loans${query}`);
  }

  // The quote's schedule, a row per month.
  quoteScheduleRow(month: string): Locator {
    return this.page.getByTestId(`quote-schedule-row-${month}`);
  }

  quoteScheduleBalance(month: string): Locator {
    return this.page.getByTestId(`quote-schedule-balance-${month}`);
  }

  // A loan's schedule, a row per month.
  scheduleTableRow(month: string): Locator {
    return this.page.getByTestId(`loan-schedule-table-row-${month}`);
  }

  scheduleTableBalance(month: string): Locator {
    return this.page.getByTestId(`loan-schedule-table-balance-${month}`);
  }

  // One part, by its id.
  scheduleButton(loanId: string): Locator {
    return this.page.getByTestId(`loan-schedule-${loanId}`);
  }

  // The customer's loans, each with its schedule.
  row(loanId: string): Locator {
    return this.page.getByTestId(`loan-row-${loanId}`);
  }

  status(loanId: string): Locator {
    return this.page.getByTestId(`loan-status-${loanId}`);
  }

  // Schedule on one loan's row, whatever its id.
  scheduleButtonIn(row: Locator): Locator {
    return row.locator('[data-testid^="loan-schedule-"]');
  }
}
