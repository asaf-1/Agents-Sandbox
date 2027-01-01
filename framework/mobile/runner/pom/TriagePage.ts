// Triage in the Test Runner app: what keeps failing, what is flaky, and what each
// failure most likely is (mobile-runner/src/screens/TriageScreen.tsx).

// The four filters.
import { ReportFilters } from "./shell/ReportFilters";

export class TriagePage extends ReportFilters {
  // The screen, and the part of it that scrolls.
  get page() {
    return $("id=panel-triage");
  }
  get list() {
    return $("id=triage-page");
  }

  // The kinds of failure.
  get kinds() {
    return $("id=triage-categories");
  }

  // A line of each list, by its place from 0, and what opens under it.
  line(list: "failing" | "flaky" | "group", index: number) {
    return $(`id=triage-${list}-${index}`);
  }
  detail(list: "failing" | "flaky" | "group", index: number) {
    return $(`id=triage-${list}-${index}-detail`);
  }
}
