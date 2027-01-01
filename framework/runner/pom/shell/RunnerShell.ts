// What is around every screen of the test runner's website: the header, the
// tabs, the Running now line and the footer.
// One page object, shared by every test that uses them.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

// The tabs, by the id each one has in its address (#/history).
export const TABS = [
  "dashboard",
  "run",
  "history",
  "reports",
  "triage",
  "users",
] as const;
export type Tab = (typeof TABS)[number];

export class RunnerShell {
  readonly page: Page;

  // The signed-in runner, and its header.
  readonly screen: Locator;
  readonly header: Locator;

  // Who is signed in, and the way out.
  readonly username: Locator;
  readonly role: Locator;
  readonly signOutButton: Locator;

  // Light, dark, or the system's own; the page itself carries the choice.
  readonly themeButton: Locator;
  readonly themeLabel: Locator;
  readonly html: Locator;

  // Where runs go: repository, branch, workflow, where the flows come from, and
  // that the pipeline is a pretend one.
  readonly target: Locator;
  readonly repo: Locator;
  readonly branch: Locator;
  readonly workflow: Locator;
  readonly flowsSource: Locator;
  readonly stubFlag: Locator;

  // Why runs can't start, when they can't.
  readonly disabledBanner: Locator;

  // The tabs, and the Running now line under them.
  readonly tabs: Locator;
  readonly liveRuns: Locator;

  // The link straight to the content, and the footer's session length.
  readonly skipLink: Locator;
  readonly sessionLength: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.screen = page.getByTestId("runner-screen");
    this.header = page.getByTestId("runner-header");
    this.username = page.getByTestId("session-username");
    this.role = page.getByTestId("session-role");
    this.signOutButton = page.getByTestId("signout-button");
    this.themeButton = page.getByTestId("theme-toggle");
    this.themeLabel = page.getByTestId("theme-label");
    this.html = page.locator("html");
    this.target = page.getByTestId("dispatch-readout");
    this.repo = page.getByTestId("dispatch-repo");
    this.branch = page.getByTestId("dispatch-ref");
    this.workflow = page.getByTestId("dispatch-workflow");
    this.flowsSource = page.getByTestId("flows-source");
    this.stubFlag = page.getByTestId("dispatch-stub");
    this.disabledBanner = page.getByTestId("dispatch-banner");
    this.tabs = page.getByTestId("tabbar");
    this.liveRuns = page.getByTestId("live-runs");
    this.skipLink = page.getByTestId("skip-link");
    this.sessionLength = page.getByTestId("footer-session");
  }

  // Opens the runner, at an address such as "#/history" when one is given.
  async goto(address = ""): Promise<void> {
    await this.page.goto(`/${address}`);
  }

  // One tab's button, and the screen it opens.
  tab(name: Tab): Locator {
    return this.page.getByTestId(`tab-${name}`);
  }
  panel(name: Tab): Locator {
    return this.page.getByTestId(`panel-${name}`);
  }

  // One run's row on the Running now line, by its id: other tests' runs can be
  // on the line too.
  liveRun(id: string): Locator {
    return this.page.locator(`[data-testid="live-run"][data-run-id="${id}"]`);
  }
  liveRunName(id: string): Locator {
    return this.liveRun(id).getByTestId("live-run-name");
  }
  liveRunTime(id: string): Locator {
    return this.liveRun(id).getByTestId("live-run-time");
  }
  liveRunOpen(id: string): Locator {
    return this.liveRun(id).getByTestId("live-run-open");
  }
}
