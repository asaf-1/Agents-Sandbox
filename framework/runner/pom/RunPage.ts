// The Run screen (#/run): pick what to run from three levels (Suites, Pages,
// Single checks), and the options a run starts with.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

// The three levels, by the kind of flow each one lists.
export type Level = "group" | "spec" | "suite";

export class RunPage {
  readonly page: Page;

  // The screen, its title, how many flows the list shows, and Refresh.
  readonly root: Locator;
  readonly heading: Locator;
  readonly count: Locator;
  readonly refreshButton: Locator;
  readonly error: Locator;
  readonly status: Locator;

  // The sentence under the levels, the two drop-downs, and the search.
  readonly levelNote: Locator;
  readonly typeSelect: Locator;
  readonly headingSelect: Locator;
  readonly search: Locator;

  // The list: its rows, its headings, and what it says when nothing matches.
  readonly list: Locator;
  readonly rows: Locator;
  readonly headings: Locator;
  readonly nothingMatches: Locator;
  readonly clearFiltersButton: Locator;

  // Run options: a card that opens, its one-line summary, and Reset.
  readonly options: Locator;
  readonly optionsToggle: Locator;
  readonly optionsSummary: Locator;
  readonly resetButton: Locator;

  // Where the site runs.
  readonly environment: Locator;
  readonly environmentHint: Locator;
  readonly targetUrl: Locator;
  readonly targetHint: Locator;

  // How it runs.
  readonly browser: Locator;
  readonly shards: Locator;
  readonly retries: Locator;
  readonly workers: Locator;

  // Why it runs, and how many letters that is.
  readonly reason: Locator;
  readonly reasonCount: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("panel-run");
    this.heading = page.getByTestId("run-panel");
    this.count = page.getByTestId("flow-count");
    this.refreshButton = page.getByTestId("flows-refresh");
    this.error = page.getByTestId("flows-error");
    this.status = page.getByTestId("run-status");
    this.levelNote = page.getByTestId("picker-level-note");
    this.typeSelect = page.getByTestId("flow-pick");
    this.headingSelect = page.getByTestId("flow-pick-section");
    this.search = page.getByTestId("flow-filter");
    this.list = page.getByTestId("flow-list");
    this.rows = this.list.getByTestId("flow-row");
    this.headings = this.list.getByTestId("flow-section");
    this.nothingMatches = page.getByTestId("flow-list-empty");
    this.clearFiltersButton = page.getByTestId("flow-filters-clear");
    this.options = page.getByTestId("options-card");
    this.optionsToggle = this.options.locator("summary");
    this.optionsSummary = page.getByTestId("options-summary");
    this.resetButton = page.getByTestId("options-reset");
    this.environment = page.getByTestId("option-environment");
    this.environmentHint = page.getByTestId("option-environment-hint");
    this.targetUrl = page.getByTestId("option-target-url");
    this.targetHint = page.getByTestId("option-target-hint");
    this.browser = page.getByTestId("option-browser");
    this.shards = page.getByTestId("option-shards");
    this.retries = page.getByTestId("option-retries");
    this.workers = page.getByTestId("option-workers");
    this.reason = page.getByTestId("option-reason");
    this.reasonCount = page.getByTestId("reason-count");
  }

  // Opens the screen by its address.
  async goto(): Promise<void> {
    await this.page.goto("/#/run");
  }

  // One level's button, and how many flows it has.
  levelButton(level: Level): Locator {
    return this.page.getByTestId(`picker-level-${level}`);
  }
  levelCount(level: Level): Locator {
    return this.page.getByTestId(`picker-count-${level}`);
  }

  // One flow's row, and its parts: name, sentence, number of tests, time, how
  // it went last time, and Run.
  row(flowId: string): Locator {
    return this.page.locator(
      `[data-testid="flow-row"][data-flow-id="${flowId}"]`,
    );
  }
  nameOf(flowId: string): Locator {
    return this.row(flowId).getByTestId("flow-name");
  }
  summaryOf(flowId: string): Locator {
    return this.row(flowId).getByTestId("flow-summary");
  }
  testsOf(flowId: string): Locator {
    return this.row(flowId).getByTestId("flow-tests");
  }
  timeOf(flowId: string): Locator {
    return this.row(flowId).getByTestId("flow-time");
  }
  lastRunOf(flowId: string): Locator {
    return this.row(flowId).getByTestId("flow-last");
  }
  runButton(flowId: string): Locator {
    return this.page.locator(
      `[data-testid="flow-run"][data-flow-id="${flowId}"]`,
    );
  }
  pythonIconOf(flowId: string): Locator {
    return this.row(flowId).locator('use[href="#icon-python"]');
  }

  // The suites under one heading (Functional, Mobile...), of the list alone.
  suitesUnder(category: string): Locator {
    return this.list
      .locator(`[data-testid="suite-section"][data-category="${category}"]`)
      .getByTestId("flow-row");
  }

  // The flow ids of these rows, in the order they show.
  async idsOf(rows: Locator = this.rows): Promise<string[]> {
    return rows.evaluateAll((found) =>
      found.map((row) => row.getAttribute("data-flow-id") || ""),
    );
  }

  // One choice of the first drop-down, and one of its groups of choices.
  typeChoice(value: string): Locator {
    return this.typeSelect.locator(`option[value="${value}"]`);
  }
  typeChoiceGroup(label: string): Locator {
    return this.typeSelect.locator(`optgroup[label="${label}"]`);
  }

  // One choice of the second drop-down.
  headingChoice(value: string): Locator {
    return this.headingSelect.locator(`option[value="${value}"]`);
  }

  // The list's headings with how many rows each has ("bank-screens 12"), and
  // the same read from the choices of the second drop-down.
  async headingsShown(): Promise<string[]> {
    return this.headings.evaluateAll((sections) =>
      sections.map(
        (section) =>
          `${section.getAttribute("data-area")} ${section.querySelectorAll('[data-testid="flow-row"]').length}`,
      ),
    );
  }
  async headingsOffered(): Promise<string[]> {
    return this.headingSelect
      .locator("option")
      .evaluateAll((options) =>
        options
          .filter((option) => (option as HTMLOptionElement).value)
          .map(
            (option) =>
              `${(option as HTMLOptionElement).value} ${(option.textContent || "").replace(/.*\((\d+)\)$/, "$1")}`,
          ),
      );
  }
}
