// Run in the Test Runner app: everything that can be run, by suite, page or
// single check (mobile-runner/src/screens/RunScreen.tsx).

// The drop-down.
import { Dropdown } from "./shell/Dropdown";

export class RunPage {
  // The screen, and the list on it.
  get page() {
    return $("id=panel-run");
  }
  get list() {
    return $("id=flow-list");
  }

  // The three levels: Suites (group), Pages (spec), Single checks (suite).
  level(kind: "group" | "spec" | "suite") {
    return $(`id=level-${kind}`);
  }

  // The Type drop-down, the search, and the x that empties it.
  readonly type = new Dropdown("flow-pick");
  get search() {
    return $("id=flow-filter");
  }
  get emptySearch() {
    return $("id=flow-filter-clear");
  }

  // The line that opens Run options.
  get options() {
    return $("id=options-open");
  }

  // What a search or a choice found ("1 of 22 suites") with its Clear; what the
  // list says when nothing fits, and the button that clears it then.
  get found() {
    return $("id=flow-count");
  }
  get clear() {
    return $("id=flow-filters-clear");
  }
  get nothing() {
    return $("id=flow-list-empty");
  }
  get clearSearch() {
    return $("id=flow-filters-reset");
  }

  // A category's line, and something to run under it.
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
