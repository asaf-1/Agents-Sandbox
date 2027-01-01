// Reports in the Test Runner app: how the tests have been doing in a period
// (mobile-runner/src/screens/ReportsScreen.tsx).

// The four filters.
import { ReportFilters } from "./shell/ReportFilters";

export class ReportsPage extends ReportFilters {
  // The screen, and the part of it that scrolls.
  get page() {
    return $("id=panel-reports");
  }
  get list() {
    return $("id=reports-page");
  }

  // Four numbers, and the first one's whole tile.
  get passRateTile() {
    return $("id=report-pass-rate");
  }
  get passRate() {
    return $("id=report-pass-rate-value");
  }
  get runs() {
    return $("id=report-runs-value");
  }
  get tests() {
    return $("id=report-tests-value");
  }
  get averageRun() {
    return $("id=report-duration-value");
  }

  // The charts.
  get reasonsChart() {
    return $("id=chart-categories");
  }
  get passRateChart() {
    return $("id=chart-pass-rate");
  }
  get testsChart() {
    return $("id=chart-tests");
  }
  get durationChart() {
    return $("id=chart-duration");
  }
  get flowsChart() {
    return $("id=chart-flows");
  }

  // A run on the pass-rate chart, by its place, and the sentence that reads the
  // pressed one out.
  passRatePoint(index: number) {
    return $(`id=chart-pass-rate-${index}`);
  }
  get passRateReadout() {
    return $("id=chart-pass-rate-readout");
  }
}
