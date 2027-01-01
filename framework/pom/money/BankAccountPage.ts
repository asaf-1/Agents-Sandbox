// One bank account's screen (/app/bank/accounts/:id).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class BankAccountPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // Bank / this account.
  readonly backLink: Locator;
  readonly number: Locator;
  readonly sendLink: Locator;

  // No such account, or not theirs.
  readonly notFound: Locator;

  // The balance.
  readonly balance: Locator;

  // The filters.
  readonly filtersForm: Locator;

  // The dates, with an error when the end is first.
  readonly fromInput: Locator;
  readonly toInput: Locator;
  readonly toError: Locator;

  // The type.
  readonly typeSelect: Locator;

  // The amount range, each with its error.
  readonly minInput: Locator;
  readonly minError: Locator;
  readonly maxInput: Locator;
  readonly maxError: Locator;

  // Apply and Clear.
  readonly applyButton: Locator;
  readonly clearButton: Locator;

  // How many lines match, and the CSV download.
  readonly count: Locator;
  readonly statementDownloadLink: Locator;

  // The history didn't load.
  readonly error: Locator;

  // Nothing matches.
  readonly empty: Locator;

  // The history.
  readonly table: Locator;

  // Previous and Next, when there is more than one page.
  readonly pager: Locator;
  readonly prevButton: Locator;
  readonly historyPage: Locator;
  readonly nextButton: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allActionsButtons: Locator;
  readonly allReportMenuItems: Locator;
  readonly allRows: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("account-page");
    this.backLink = page.getByTestId("account-back");
    this.number = page.getByTestId("account-number");
    this.sendLink = page.getByTestId("account-send");
    this.notFound = page.getByTestId("account-not-found");
    this.balance = page.getByTestId("account-balance");
    this.filtersForm = page.getByTestId("history-filters");
    this.fromInput = page.getByTestId("history-from");
    this.toInput = page.getByTestId("history-to");
    this.toError = page.getByTestId("history-to-error");
    this.typeSelect = page.getByTestId("history-type");
    this.minInput = page.getByTestId("history-min");
    this.minError = page.getByTestId("history-min-error");
    this.maxInput = page.getByTestId("history-max");
    this.maxError = page.getByTestId("history-max-error");
    this.applyButton = page.getByTestId("history-apply");
    this.clearButton = page.getByTestId("history-clear");
    this.count = page.getByTestId("history-count");
    this.statementDownloadLink = page.getByTestId("statement-download");
    this.error = page.getByTestId("history-error");
    this.empty = page.getByTestId("history-empty");
    this.table = page.getByTestId("history-table");
    this.pager = page.getByTestId("history-pager");
    this.prevButton = page.getByTestId("history-prev");
    this.historyPage = page.getByTestId("history-page");
    this.nextButton = page.getByTestId("history-next");
    this.allActionsButtons = page.locator('[data-testid^="history-actions-"]');
    this.allReportMenuItems = page.locator('[data-testid^="history-report-"]');
    this.allRows = page.locator('[data-testid^="history-row-"]');
  }

  // Opens the screen of one id, with a query such as "?runKey=..." when given.
  async goto(id: string, query = ""): Promise<void> {
    await this.page.goto(`/app/bank/accounts/${id}${query}`);
  }

  // The history.
  row(id: string): Locator {
    return this.page.getByTestId(`history-row-${id}`);
  }

  amount(id: string): Locator {
    return this.page.getByTestId(`history-amount-${id}`);
  }

  // Report a problem opens Support about this line.
  actionsButton(id: string): Locator {
    return this.page.getByTestId(`history-actions-${id}`);
  }

  reportMenuItem(id: string): Locator {
    return this.page.getByTestId(`history-report-${id}`);
  }
}
