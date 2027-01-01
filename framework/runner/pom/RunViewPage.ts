// One run's own page (#/runs/<id>): how far it is, what failed, its files and
// its console output.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class RunViewPage {
  readonly page: Page;

  // The screen, its title, and who started the run and when.
  readonly root: Locator;
  readonly title: Locator;
  readonly subtitle: Locator;
  readonly outcome: Locator;
  readonly status: Locator;

  // Its buttons.
  readonly historyButton: Locator;
  readonly cancelButton: Locator;
  readonly runAgainButton: Locator;
  readonly gitHubLink: Locator;

  // Plan, Tests and Report.
  readonly steps: Locator;

  // This run: its facts. Result: the counts, what failed, and why there is
  // nothing to show.
  readonly facts: Locator;
  readonly results: Locator;
  readonly counts: Locator;
  readonly failures: Locator;
  readonly outcomeNote: Locator;
  readonly noResults: Locator;

  // The files the run produced.
  readonly files: Locator;
  readonly fileRows: Locator;

  // The console output, one job at a time.
  readonly logs: Locator;
  readonly jobTabs: Locator;
  readonly logText: Locator;
  readonly refreshLogsButton: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("panel-run-view");
    this.title = page.getByTestId("run-view-title");
    this.subtitle = page.getByTestId("run-view-subtitle");
    this.outcome = page.getByTestId("run-view-outcome");
    this.status = page.getByTestId("run-view-status");
    this.historyButton = page.getByTestId("run-view-back");
    this.cancelButton = page.getByTestId("run-view-cancel");
    this.runAgainButton = page.getByTestId("run-view-rerun");
    this.gitHubLink = page.getByTestId("run-view-open");
    this.steps = page.getByTestId("rail-step");
    this.facts = page.getByTestId("run-view-facts");
    this.results = page.getByTestId("run-view-results");
    this.counts = page.getByTestId("run-view-counts");
    this.failures = page.getByTestId("run-view-failure");
    this.outcomeNote = page.getByTestId("run-view-outcome-note");
    this.noResults = page.getByTestId("run-view-results-unavailable");
    this.files = page.getByTestId("run-view-artifacts");
    this.fileRows = page.getByTestId("run-view-artifact");
    this.logs = page.getByTestId("run-view-logs");
    this.jobTabs = this.logs.getByTestId("log-job-tab");
    this.logText = this.logs.getByTestId("log-output");
    this.refreshLogsButton = this.logs.getByTestId("log-refresh");
  }

  // Opens a run's page by its address.
  async goto(id: string): Promise<void> {
    await this.page.goto(`/#/runs/${id}`);
  }

  // One step of the run: Plan, Tests or Report.
  step(name: string): Locator {
    return this.steps.filter({ hasText: name });
  }
}
