// The Your progress screen (/app/practice/progress).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class PracticeProgressPage {
  readonly page: Page;

  // How many faults there are.
  readonly note: Locator;
  readonly progress: Locator;

  // Opened.
  readonly retryButton: Locator;

  // The screen.
  readonly root: Locator;

  // Couldn't load, with nothing to show.
  readonly loadError: Locator;

  // Practice mode.
  readonly state: Locator;

  // A refresh failed.
  readonly stale: Locator;

  // How to use the page.
  readonly progressHow: Locator;

  // The count, Start over, and a dot per fault by level.
  readonly card: Locator;

  // Start over, after a second press to be sure.
  readonly startOverButton: Locator;

  // Start over, asking first.
  readonly confirm: Locator;
  readonly startOverYesButton: Locator;
  readonly startOverCancelButton: Locator;

  // A dot per fault, a line per level, once the list has arrived (before that
  // every count would read 0).
  readonly tracker: Locator;

  // What went wrong.
  readonly error: Locator;

  // Which faults the list shows, with how many each tab holds.
  readonly show: Locator;

  // Loading.
  readonly loading: Locator;

  // The tab holds nothing.
  readonly showEmpty: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allBugFoundButtons: Locator;
  readonly allBugOpenButtons: Locator;
  readonly allBugToggleButtons: Locator;
  readonly allDotButtons: Locator;

  // Every fault's line, the lines switched on, and the words for off.
  readonly rows: Locator;
  readonly rowsOn: Locator;
  readonly offMessage: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.note = page.getByTestId("practice-progress-note");
    this.progress = page.getByTestId("practice-progress");
    this.retryButton = page.getByTestId("practice-retry");
    this.root = page.getByTestId("practice-progress-page");
    this.loadError = page.getByTestId("practice-load-error");
    this.state = page.getByTestId("practice-state");
    this.stale = page.getByTestId("practice-stale");
    this.progressHow = page.getByTestId("progress-how");
    this.card = page.getByTestId("practice-progress-card");
    this.startOverButton = page.getByTestId("practice-start-over");
    this.confirm = page.getByTestId("practice-confirm");
    this.startOverYesButton = page.getByTestId("practice-start-over-yes");
    this.startOverCancelButton = page.getByTestId("practice-start-over-cancel");
    this.tracker = page.getByTestId("practice-tracker");
    this.error = page.getByTestId("practice-error");
    this.show = page.getByTestId("practice-show");
    this.loading = page.getByTestId("practice-loading");
    this.showEmpty = page.getByTestId("practice-show-empty");
    this.allBugFoundButtons = page.locator('[data-testid^="bug-found-"]');
    this.allBugOpenButtons = page.locator('[data-testid^="bug-open-"]');
    this.allBugToggleButtons = page.locator('[data-testid^="bug-toggle-"]');
    this.allDotButtons = page.locator('[data-testid^="practice-dot-"]');
    this.rows = page.locator(".bug-row");
    this.rowsOn = page.locator(".bug-row.is-armed");
    this.offMessage = page.getByText("Practice mode is off");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/practice/progress${query}`);
  }

  // How many faults there are.
  bug(flag: string): Locator {
    return this.page.getByTestId(`bug-${flag}`);
  }

  // The tick.
  bugFoundButton(flag: string): Locator {
    return this.page.getByTestId(`bug-found-${flag}`);
  }

  // The title, its kind and verdict.
  bugOpenButton(flag: string): Locator {
    return this.page.getByTestId(`bug-open-${flag}`);
  }

  bugVerdict(flag: string): Locator {
    return this.page.getByTestId(`bug-verdict-${flag}`);
  }

  // On or off for this visitor alone.
  bugToggleButton(flag: string): Locator {
    return this.page.getByTestId(`bug-toggle-${flag}`);
  }

  // Opened.
  bugDetails(flag: string): Locator {
    return this.page.getByTestId(`bug-details-${flag}`);
  }

  bugRevealButton(flag: string): Locator {
    return this.page.getByTestId(`bug-reveal-${flag}`);
  }

  bugAnswer(flag: string): Locator {
    return this.page.getByTestId(`bug-answer-${flag}`);
  }

  // A dot per fault, a line per level, once the list has arrived (before that
  // every count would read 0).
  dotButton(flag: string): Locator {
    return this.page.getByTestId(`practice-dot-${flag}`);
  }

  levelCount(levelId: string): Locator {
    return this.page.getByTestId(`practice-level-count-${levelId}`);
  }

  // Which faults the list shows, with how many each tab holds.
  showButton(id: string): Locator {
    return this.page.getByTestId(`practice-show-${id}`);
  }

  // The faults the tab shows, a group per level.
  bugGroupFoldButton(levelId: string): Locator {
    return this.page.getByTestId(`bug-group-fold-${levelId}`);
  }

  // Locked while switching, and while the list is not up to date.
  bugGroupToggleButton(levelId: string): Locator {
    return this.page.getByTestId(`bug-group-toggle-${levelId}`);
  }

  bugGroup(levelId: string): Locator {
    return this.page.getByTestId(`bug-group-${levelId}`);
  }

  // Every fault's line in one level.
  rowsOf(level: string): Locator {
    return this.bugGroup(level).locator(".bug-row");
  }

  // The lines switched on in one level.
  rowsOnIn(level: string): Locator {
    return this.bugGroup(level).locator(".bug-row.is-armed");
  }
}
