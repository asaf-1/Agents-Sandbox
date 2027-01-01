// A run's own screen in the Test Runner app: its three stages, what the tests
// said, and its files (mobile-runner/src/screens/RunViewScreen.tsx).

export class RunViewPage {
  // The screen, the part of it that scrolls, and why the run can't be shown.
  get page() {
    return $("id=panel-run-view");
  }
  get list() {
    return $("id=run-view-page");
  }
  get problem() {
    return $("id=run-view-error");
  }

  // Its number and who started it; how it stands (Queued, Running, Passed,
  // Failed, Cancelled…); and a stage's words.
  get subtitle() {
    return $("id=run-view-subtitle");
  }
  get outcome() {
    return $("id=run-view-outcome");
  }
  stage(name: "plan" | "tests" | "report") {
    return $(`id=stage-${name}-text`);
  }

  // Its buttons. Run again takes the place of Cancel run when it is over.
  get cancel() {
    return $("id=run-view-cancel");
  }
  get again() {
    return $("id=run-view-rerun");
  }
  get gitHub() {
    return $("id=run-view-open");
  }

  // The result: how many tests passed, failed, were flaky or skipped.
  get results() {
    return $("id=run-view-results");
  }
  count(name: "passed" | "failed" | "flaky" | "skipped") {
    return $(`id=count-${name}`);
  }

  // The line that opens the console output, the run's facts, and the files it left.
  get output() {
    return $("id=log-open");
  }
  get facts() {
    return $("id=run-view-facts");
  }
  // A run leaves several files, and each line has the same testID: the first one.
  get file() {
    return $(
      'android=new UiSelector().resourceId("run-view-artifact").instance(0)',
    );
  }

  // Waits until a finished run's results are drawn. They arrive a moment after
  // the run itself and push everything under them down, so nothing further down
  // is looked for before.
  async resultsDrawn(): Promise<void> {
    await this.count("passed").waitForDisplayed();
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
