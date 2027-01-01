// Smoke for Reports and Triage in the Test Runner app: each opens with every part
// in its place.
//
// Nothing is pressed but the tabs: what the filters and the lines do is in
// tests/mobile-runner/sanity/reports-sanity.spec.ts.

// The app on a runner of the test's own; looking at a whole screen; the result
// block; the screens.
import type { Part } from "../../../framework/mobile/android";
import { seeWhole } from "../../../framework/mobile/look";
import { expected } from "../../../framework/mobile/resultBlock";
import {
  openRunner,
  signInToRunner,
} from "../../../framework/mobile/runnerApp";
import { ReportsPage } from "../../../framework/mobile/runner/pom/ReportsPage";
import { TriagePage } from "../../../framework/mobile/runner/pom/TriagePage";
import { RunnerTabs } from "../../../framework/mobile/runner/pom/shell/RunnerTabs";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const reports = new ReportsPage();
const triage = new TriagePage();

// The four filters, which both screens have.
const filtersOf = (screen: ReportsPage | TriagePage): [string, Part][] => [
  ["Period", screen.period.box],
  ["Flow", screen.flow.box],
  ["Started by", screen.startedBy.box],
  ["Outcome", screen.outcome.box],
];

describe("Smoke: Reports and Triage in the Test Runner app", () => {
  it("Reports and Triage show every part", async () => {
    expected(
      "Reports: four filters, four numbers and five charts; Triage: four filters, the kinds of failure, and a line in each of its three lists; no problem on either",
    );
    const runner = await openRunner();
    await signInToRunner(await runner.api.signUp("phone-user"));

    await tabs.open("reports");
    await seeWhole("Reports", reports, tabs.toast, [
      ...filtersOf(reports),
      ["Runs passed", reports.passRate],
      ["Runs", reports.runs],
      ["Tests run", reports.tests],
      ["Average run", reports.averageRun],
      ["Why tests failed", reports.reasonsChart],
      ["Pass rate, run by run", reports.passRateChart],
      ["Tests per run", reports.testsChart],
      ["How long runs took", reports.durationChart],
      ["Failures by flow", reports.flowsChart],
    ]);

    await tabs.open("triage");
    await seeWhole("Triage", triage, tabs.toast, [
      ...filtersOf(triage),
      ["Kinds of failure", triage.kinds],
      ["a test that fails often", triage.line("failing", 0)],
      ["a flaky test", triage.line("flaky", 0)],
      ["an error shared by tests", triage.line("group", 0)],
    ]);
  });
});
