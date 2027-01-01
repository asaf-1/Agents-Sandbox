// History in the Test Runner app: every run, newest first
// (mobile-runner/src/screens/HistoryScreen.tsx).

// The drop-down.
import { Dropdown } from "./shell/Dropdown";

export class HistoryPage {
  // The screen, and the list on it.
  get page() {
    return $("id=panel-history");
  }
  get list() {
    return $("id=history-list");
  }

  // The search, the x that empties it, and the Outcome drop-down.
  get search() {
    return $("id=history-search");
  }
  get emptySearch() {
    return $("id=history-search-clear");
  }
  readonly outcome = new Dropdown("history-filter");

  // How many runs show; what the list says when none fits, and the button that
  // clears the filters then.
  get count() {
    return $("id=history-count");
  }
  get nothing() {
    return $("id=history-empty");
  }
  get clear() {
    return $("id=history-clear");
  }

  // One run's line, by its number.
  run(number: number) {
    return $(`id=run-${number}`);
  }
}
