// The four filters over Reports and Triage in the Test Runner app, which share
// them (ReportFilters in mobile-runner/src/screens/ReportsScreen.tsx).

// The drop-downs.
import { Dropdown } from "./Dropdown";

export class ReportFilters {
  readonly period = new Dropdown("report-window");
  readonly flow = new Dropdown("report-flow");
  readonly startedBy = new Dropdown("report-actor");
  readonly outcome = new Dropdown("report-outcome");
}
