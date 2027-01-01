// The one question before a run starts ("Run Smoke Test?"). The Dashboard, Run,
// History and a run's own page all ask it.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class RunQuestion {
  readonly page: Page;

  // The dialog, its title, and what the run checks.
  readonly root: Locator;
  readonly title: Locator;
  readonly what: Locator;

  // The facts: how many tests, where, on which browser or device, on how many
  // machines, and how long.
  readonly tests: Locator;
  readonly where: Locator;
  readonly browser: Locator;
  readonly device: Locator;
  readonly machines: Locator;
  readonly estimate: Locator;

  // The reason, a note, and the two answers.
  readonly reason: Locator;
  readonly note: Locator;
  readonly startButton: Locator;
  readonly notNowButton: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("run-confirm");
    this.title = page.getByTestId("run-confirm-title");
    this.what = page.getByTestId("run-confirm-what");
    this.tests = page.getByTestId("run-confirm-tests");
    this.where = page.getByTestId("run-confirm-where");
    this.browser = page.getByTestId("run-confirm-browser");
    this.device = page.getByTestId("run-confirm-device");
    this.machines = page.getByTestId("run-confirm-shards");
    this.estimate = page.getByTestId("run-confirm-estimate");
    this.reason = page.getByTestId("run-confirm-reason");
    this.note = page.getByTestId("run-confirm-note");
    this.startButton = page.getByTestId("run-confirm-start");
    this.notNowButton = page.getByTestId("run-confirm-cancel");
  }
}
