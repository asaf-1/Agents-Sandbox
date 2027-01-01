// History (#/history): every run, newest first.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class HistoryPage {
  readonly page: Page;

  // The screen, its title, how many runs it shows, and Refresh.
  readonly root: Locator;
  readonly heading: Locator;
  readonly count: Locator;
  readonly refreshButton: Locator;
  readonly status: Locator;

  // The search, and the outcome drop-down.
  readonly search: Locator;
  readonly outcomeSelect: Locator;

  // The table, its rows, and what it says when nothing matches.
  readonly table: Locator;
  readonly rows: Locator;
  readonly nothingMatches: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("panel-history");
    this.heading = page.getByTestId("history-panel");
    this.count = page.getByTestId("history-count");
    this.refreshButton = page.getByTestId("history-refresh");
    this.status = page.getByTestId("history-status");
    this.search = page.getByTestId("history-search");
    this.outcomeSelect = page.getByTestId("history-filter");
    this.table = page.getByTestId("history-table");
    this.rows = page.getByTestId("history-row");
    this.nothingMatches = page.getByTestId("history-empty");
  }

  // Opens the screen by its address.
  async goto(): Promise<void> {
    await this.page.goto("/#/history");
  }

  // One run's row: by its id, by the reason it was started for, or by who
  // started it. Other tests start runs too, so a row is never found by its
  // place.
  row(id: string): Locator {
    return this.page.locator(
      `[data-testid="history-row"][data-run-id="${id}"]`,
    );
  }
  rowWithReason(reason: string): Locator {
    return this.rows.filter({
      has: this.page.getByTestId("history-reason").filter({ hasText: reason }),
    });
  }
  rowsStartedBy(name: string): Locator {
    return this.rows.filter({
      has: this.page.getByTestId("history-actor").filter({ hasText: name }),
    });
  }

  // The parts of one row.
  titleIn(row: Locator): Locator {
    return row.getByTestId("history-title");
  }
  flowIdIn(row: Locator): Locator {
    return row.getByTestId("history-flow-id");
  }
  startedByIn(row: Locator): Locator {
    return row.getByTestId("history-actor");
  }
  viewButtonIn(row: Locator): Locator {
    return row.getByTestId("run-view");
  }
  runAgainButtonIn(row: Locator): Locator {
    return row.getByTestId("run-rerun");
  }
  cancelButtonIn(row: Locator): Locator {
    return row.getByTestId("run-cancel");
  }
  logsButtonIn(row: Locator): Locator {
    return row.getByTestId("run-logs");
  }

  // The console output that opens under a run's row: one tab per job, and the
  // text of the chosen one.
  logs(id: string): Locator {
    return this.page.locator(`[data-testid="log-row"][data-run-id="${id}"]`);
  }
  jobTabs(id: string): Locator {
    return this.logs(id).getByTestId("log-job-tab");
  }
  logText(id: string): Locator {
    return this.logs(id).getByTestId("log-output");
  }
}
