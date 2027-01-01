// The Dashboard of the Test Runner app: how recent runs went, the usual suites,
// and the latest runs (mobile-runner/src/screens/DashboardScreen.tsx).

export class DashboardPage {
  // The screen, and the part of it that scrolls.
  get page() {
    return $("id=panel-dashboard");
  }
  get list() {
    return $("id=dashboard-page");
  }

  // Four numbers, and the first one's value: how many runs there are. Each opens
  // the screen behind it.
  get runs() {
    return $("id=tile-total-value");
  }
  get runsTile() {
    return $("id=tile-total");
  }
  get passedTile() {
    return $("id=tile-success");
  }
  get runningTile() {
    return $("id=tile-active");
  }
  get thingsToRunTile() {
    return $("id=tile-flows");
  }

  // The links over the two lists.
  get allSuites() {
    return $("id=all-suites");
  }
  get allRuns() {
    return $("id=all-runs");
  }

  // One of the usual suites, by its id, and one of the latest runs, by its number.
  suite(flowId: string) {
    return $(`id=flow-${flowId}`);
  }
  run(number: number) {
    return $(`id=run-${number}`);
  }
}
