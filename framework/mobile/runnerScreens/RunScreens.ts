// The screens a run goes through in the runner app: picking a suite on Run, the
// options, the "Run this?" sheet, the run's own screen, and its console output
// (mobile-runner/src/screens/ and src/components/sheets.tsx), by testID.

// The result block, and waiting for a list to stop before a press.
import { step } from "../resultBlock";
import { pressLine } from "../runnerApp";

// Run: everything that can be run.
export class RunScreen {
  get search() {
    return $("id=flow-filter");
  }
  // What a search found ("1 of 22 suites"), what it says when nothing fits,
  // and the button that empties it then.
  get found() {
    return $("id=flow-count");
  }
  get nothing() {
    return $("id=flow-list-empty");
  }
  get clearSearch() {
    return $("id=flow-filters-reset");
  }
  category(key: string) {
    return $(`id=category-${key}`);
  }
  flow(id: string) {
    return $(`id=flow-${id}`);
  }

  // Opens Functional, and waits until its suites are drawn. Scrolling to a suite
  // before that goes past it: it is not there yet, so the list is scrolled on
  // (found 2026-12-20: it failed in one run of three).
  async openFunctional(): Promise<void> {
    await this.category("functional").click();
    await this.flow("group-smoke").waitForDisplayed();
  }
}

// The "Run this?" sheet.
export class RunSheet {
  get title() {
    return $("id=sheet-title");
  }
  get tests() {
    return $("id=run-confirm-tests");
  }
  get reason() {
    return $("id=run-confirm-reason");
  }
  get notNow() {
    return $("id=run-confirm-cancel");
  }
  get start() {
    return $("id=run-confirm-start");
  }
}

// A run's own screen.
export class RunViewScreen {
  get page() {
    return $("id=panel-run-view");
  }
  // How it stands (Queued, Running, Passed, Failed, Cancelled…), and a stage's
  // words (plan, tests, report).
  get outcome() {
    return $("id=run-view-outcome");
  }
  stage(name: "plan" | "tests" | "report") {
    return $(`id=stage-${name}-text`);
  }
  get cancel() {
    return $("id=run-view-cancel");
  }
  get again() {
    return $("id=run-view-rerun");
  }

  // Waits until a finished run's results are drawn. They arrive a moment after
  // the run itself and push everything under them down, so nothing further down
  // is looked for before.
  async resultsDrawn(): Promise<void> {
    await $("id=count-passed").waitForDisplayed();
  }

  // Waits until the run stands like this, with nothing pressed: the app asks
  // the runner again every 5 seconds by itself.
  async becomes(outcome: string): Promise<void> {
    await expect(this.outcome).toHaveText(outcome, {
      wait: 60_000,
      message: `the run's screen changes to ${outcome} by itself`,
    });
  }
}

// A run's console output.
export class LogScreen {
  // The job shown, the last line of its output, and the End button.
  get job() {
    return $("id=log-job-value");
  }
  get lastLine() {
    return $("id=log-last-line");
  }
  get end() {
    return $("id=log-end");
  }
  // The search through it: its box, "1/5", and the next match.
  get search() {
    return $("id=log-find");
  }
  get found() {
    return $("id=log-found");
  }
  get next() {
    return $("id=log-next");
  }
}

// Starts a suite from the Dashboard's list, through the sheet; done when the
// run's screen is open.
export async function startFromDashboard(flowId: string): Promise<void> {
  const sheet = new RunSheet();
  await step(`press ${flowId} on the Dashboard, then Start run`, async () => {
    await pressLine(`flow-${flowId}`);
    await sheet.start.click();
    await expect(new RunViewScreen().page).toBeDisplayed({
      message: "Start run opens the run's own screen",
    });
  });
}
