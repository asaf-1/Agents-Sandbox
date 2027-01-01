// Reports (#/reports): how the tests have been doing over 1, 7 or 14 days.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class ReportsPage {
  readonly page: Page;

  // The screen, its title, the period it shows, and Refresh.
  readonly root: Locator;
  readonly heading: Locator;
  readonly period: Locator;
  readonly refreshButton: Locator;
  readonly error: Locator;
  readonly status: Locator;

  // Four filters: period, flow, who started it, and outcome.
  readonly periodSelect: Locator;
  readonly flowSelect: Locator;
  readonly startedBySelect: Locator;
  readonly outcomeSelect: Locator;

  // Four figures.
  readonly passRate: Locator;
  readonly runs: Locator;
  readonly tests: Locator;
  readonly averageRun: Locator;

  // Six charts.
  readonly resultsChart: Locator;
  readonly reasonsChart: Locator;
  readonly passRateChart: Locator;
  readonly testsChart: Locator;
  readonly durationChart: Locator;
  readonly flowsChart: Locator;

  // What the charts draw: a point per run, a bar per run, a bar per flow.
  readonly passRatePoints: Locator;
  readonly testBars: Locator;
  readonly flowBars: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("panel-reports");
    this.heading = this.root.getByRole("heading", { level: 2 });
    this.period = page.getByTestId("reports-period");
    this.refreshButton = page.getByTestId("reports-refresh");
    this.error = page.getByTestId("reports-error");
    this.status = page.getByTestId("reports-status");
    this.periodSelect = page.getByTestId("reports-window");
    this.flowSelect = page.getByTestId("reports-flow");
    this.startedBySelect = page.getByTestId("reports-actor");
    this.outcomeSelect = page.getByTestId("reports-outcome");
    this.passRate = page.getByTestId("report-pass-rate");
    this.runs = page.getByTestId("report-runs");
    this.tests = page.getByTestId("report-tests");
    this.averageRun = page.getByTestId("report-duration");
    this.resultsChart = page.getByTestId("chart-outcomes");
    this.reasonsChart = page.getByTestId("chart-categories");
    this.passRateChart = page.getByTestId("chart-pass-rate");
    this.testsChart = page.getByTestId("chart-tests");
    this.durationChart = page.getByTestId("chart-duration");
    this.flowsChart = page.getByTestId("chart-flows");
    this.passRatePoints = this.passRateChart.locator("circle");
    this.testBars = this.testsChart.getByTestId("chart-bar");
    this.flowBars = this.flowsChart.getByTestId("hbar");
  }

  // Opens the screen by its address.
  async goto(): Promise<void> {
    await this.page.goto("/#/reports");
  }

  // A chart's legend, one line of it, its drawing, and what it says when there
  // is nothing to count.
  legendOf(chart: Locator): Locator {
    return chart.getByTestId("legend-item");
  }
  legendLine(chart: Locator, key: string): Locator {
    return chart.locator(`[data-testid="legend-item"][data-key="${key}"]`);
  }
  drawingOf(chart: Locator): Locator {
    return chart.locator("svg");
  }
  emptyIn(chart: Locator): Locator {
    return chart.getByTestId("chart-empty");
  }
}
