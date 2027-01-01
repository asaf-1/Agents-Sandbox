// The Dashboard (#/dashboard): how recent runs went, and every suite one click
// away.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class DashboardPage {
  readonly page: Page;

  // The screen, its title, how many runs it covers, and Refresh.
  readonly root: Locator;
  readonly heading: Locator;
  readonly covers: Locator;
  readonly refreshButton: Locator;
  readonly error: Locator;

  // Four tiles: runs, passed, running now, and things to run.
  readonly totalRuns: Locator;
  readonly passRate: Locator;
  readonly activeRuns: Locator;
  readonly flows: Locator;

  // Run a suite: one row each, and the line that says what happened.
  readonly suites: Locator;
  readonly suiteRows: Locator;
  readonly status: Locator;

  // The latest runs, and View on each.
  readonly newest: Locator;
  readonly recentRuns: Locator;
  readonly viewButtons: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("panel-dashboard");
    this.heading = page.getByTestId("dashboard-panel");
    this.covers = page.getByTestId("dashboard-window");
    this.refreshButton = page.getByTestId("dashboard-refresh");
    this.error = page.getByTestId("dashboard-error");
    this.totalRuns = page.getByTestId("tile-total");
    this.passRate = page.getByTestId("tile-success");
    this.activeRuns = page.getByTestId("tile-active");
    this.flows = page.getByTestId("tile-flows");
    this.suites = page.getByTestId("quick-runs");
    this.suiteRows = page.getByTestId("quick-row");
    this.status = page.getByTestId("quick-status");
    this.newest = page.getByTestId("last-run");
    this.recentRuns = page.getByTestId("recent-run");
    this.viewButtons = page.getByTestId("recent-run-view");
  }

  // Opens the screen by its address.
  async goto(): Promise<void> {
    await this.page.goto("/#/dashboard");
  }

  // The Run button of one suite.
  runButton(flowId: string): Locator {
    return this.page.locator(
      `[data-testid="quick-run"][data-flow-id="${flowId}"]`,
    );
  }

  // One recent run, by its id: its state, View and Cancel.
  recentRun(id: string): Locator {
    return this.page.locator(`[data-testid="recent-run"][data-run-id="${id}"]`);
  }
  stateOf(id: string): Locator {
    return this.recentRun(id).getByTestId("recent-run-state");
  }
  viewButton(id: string): Locator {
    return this.recentRun(id).getByTestId("recent-run-view");
  }
  cancelButton(id: string): Locator {
    return this.recentRun(id).getByTestId("recent-run-cancel");
  }
}
