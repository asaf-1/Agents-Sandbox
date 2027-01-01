// Triage (#/triage): what keeps failing, what is flaky, and what each failure
// most likely is.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class TriagePage {
  readonly page: Page;

  // The screen, its title, its two downloads, and Refresh.
  readonly root: Locator;
  readonly heading: Locator;
  readonly htmlLink: Locator;
  readonly csvLink: Locator;
  readonly refreshButton: Locator;
  readonly error: Locator;
  readonly status: Locator;

  // Four filters, the same ones as in Reports.
  readonly periodSelect: Locator;
  readonly flowSelect: Locator;
  readonly startedBySelect: Locator;
  readonly outcomeSelect: Locator;

  // The kinds of failure, with their counts.
  readonly kinds: Locator;

  // Failing most often: how many, the list, each test, and in how many runs it
  // failed.
  readonly failingCount: Locator;
  readonly failingList: Locator;
  readonly failingTests: Locator;
  readonly runsFailed: Locator;

  // Flaky, and the same error grouped.
  readonly flakyCount: Locator;
  readonly flakyTests: Locator;
  readonly groupsCount: Locator;
  readonly groups: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("panel-triage");
    this.heading = this.root.getByRole("heading", { level: 2 });
    this.htmlLink = page.getByTestId("triage-download-html");
    this.csvLink = page.getByTestId("triage-download-csv");
    this.refreshButton = page.getByTestId("triage-refresh");
    this.error = page.getByTestId("triage-error");
    this.status = page.getByTestId("triage-status");
    this.periodSelect = page.getByTestId("triage-window");
    this.flowSelect = page.getByTestId("triage-flow");
    this.startedBySelect = page.getByTestId("triage-actor");
    this.outcomeSelect = page.getByTestId("triage-outcome");
    this.kinds = page
      .getByTestId("triage-categories")
      .getByTestId("category-chip");
    this.failingCount = page.getByTestId("triage-failing-count");
    this.failingList = page.getByTestId("triage-failing");
    this.failingTests = page.getByTestId("triage-test");
    this.runsFailed = page.getByTestId("triage-runs-failed");
    this.flakyCount = page.getByTestId("triage-flaky-count");
    this.flakyTests = page.getByTestId("triage-flaky-item");
    this.groupsCount = page.getByTestId("triage-groups-count");
    this.groups = page.getByTestId("triage-group");
  }

  // Opens the screen by its address.
  async goto(): Promise<void> {
    await this.page.goto("/#/triage");
  }

  // The parts of one test in a list: the line that opens it, its kind of
  // failure, its error, and the known problems it looks like.
  openerOf(test: Locator): Locator {
    return test.locator("summary");
  }
  kindOf(test: Locator): Locator {
    return test.getByTestId("category-chip");
  }
  messageOf(test: Locator): Locator {
    return test.locator(".failure-message");
  }
  similarTo(test: Locator): Locator {
    return test.getByTestId("triage-similar");
  }
  similarItems(test: Locator): Locator {
    return test.getByTestId("similar-item");
  }

  // What a list says when it has nothing.
  emptyIn(list: Locator): Locator {
    return list.getByTestId("triage-empty");
  }
}
