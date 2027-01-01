// Smoke for the Test Runner app's screens about runs: the Dashboard, Run, Run
// options, the "Run this?" sheet, History, a run and its console output each open
// with every part in its place.
//
// Nothing is pressed but what opens the next screen: what the buttons do is in
// tests/mobile-runner/sanity/runs-sanity.spec.ts.

// A press; the app on a runner of the test's own; looking at a whole screen; the
// result block; the screens.
import { press } from "../../../framework/mobile/android";
import { seeWhole } from "../../../framework/mobile/look";
import { expected, step } from "../../../framework/mobile/resultBlock";
import {
  openRunner,
  signInToRunner,
} from "../../../framework/mobile/runnerApp";
import { DashboardPage } from "../../../framework/mobile/runner/pom/DashboardPage";
import { HistoryPage } from "../../../framework/mobile/runner/pom/HistoryPage";
import { LogPage } from "../../../framework/mobile/runner/pom/LogPage";
import { OptionsPage } from "../../../framework/mobile/runner/pom/OptionsPage";
import { RunPage } from "../../../framework/mobile/runner/pom/RunPage";
import { RunViewPage } from "../../../framework/mobile/runner/pom/RunViewPage";
import { RunnerTabs } from "../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { RunSheet } from "../../../framework/mobile/runner/pom/shell/RunSheet";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const dashboard = new DashboardPage();
const run = new RunPage();
const options = new OptionsPage();
const sheet = new RunSheet();
const history = new HistoryPage();
const view = new RunViewPage();
const log = new LogPage();

describe("Smoke: the Test Runner app's screens about runs", () => {
  it("the Dashboard, Run, Run options, the run sheet, History, a run and its output show every part", async () => {
    expected(
      "the Dashboard: four numbers, three suites, a recent run; Run: three levels, Type, the search, Run options, five categories; Run options: six choices and Reset; the sheet: the facts, the reason and both answers; History: the search, Outcome, the count, a run; a run that passed: its stages, buttons, counts, facts and files; its output: the job, the search, End",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    const past = await runner.api.pastRun(user, "group-sanity", "passed");
    await signInToRunner(user);

    await seeWhole("the Dashboard", dashboard, tabs.toast, [
      ["Refresh", tabs.refresh],
      ["Runs", dashboard.runsTile],
      ["Passed", dashboard.passedTile],
      ["Running now", dashboard.runningTile],
      ["Things to run", dashboard.thingsToRunTile],
      ["All suites", dashboard.allSuites],
      ["Smoke Test", dashboard.suite("group-smoke")],
      ["Sanity Test", dashboard.suite("group-sanity")],
      ["Regression Test", dashboard.suite("group-regression")],
      ["All runs", dashboard.allRuns],
      ["the newest run", dashboard.run(past.runNumber)],
    ]);

    await tabs.open("run");
    await seeWhole("Run", run, run.nothing, [
      ["Suites", run.level("group")],
      ["Pages", run.level("spec")],
      ["Single checks", run.level("suite")],
      ["Type", run.type.box],
      ["the search", run.search],
      ["Run options", run.options],
      ["Functional", run.category("functional")],
      ["Non-Functional", run.category("non-functional")],
      ["Performance", run.category("performance")],
      ["AI Agents", run.category("agents")],
      ["Mobile", run.category("mobile")],
    ]);

    await press(run.options, "up");
    await seeWhole("Run options", options, null, [
      ["Environment", options.environment.box],
      ["the address box", options.targetUrl],
      ["Browser", options.browser.box],
      ["Shards", options.shards.box],
      ["Retries", options.retries.box],
      ["Workers", options.workers.box],
      ["Reset", options.reset],
    ]);
    await tabs.back.click();

    await tabs.open("dashboard");
    await press(dashboard.suite("group-smoke"), "up");
    await seeWhole("the run sheet", sheet, sheet.problem, [
      ["the suite's name", sheet.title],
      ["how many tests", sheet.tests],
      ["where", sheet.where],
      ["in which browser", sheet.browser],
      ["on how many machines", sheet.machines],
      ["for how long", sheet.estimate],
      ["the reason box", sheet.reason],
      ["Not now", sheet.notNow],
      ["Start run", sheet.start],
    ]);
    await sheet.notNow.click();

    await tabs.open("history");
    await seeWhole("History", history, history.nothing, [
      ["the search", history.search],
      ["Outcome", history.outcome.box],
      ["how many runs", history.count],
      ["a run", history.run(past.runNumber)],
    ]);

    await press(history.run(past.runNumber));
    await step("the run's results are there", () => view.resultsDrawn());
    await seeWhole("the run", view, view.problem, [
      ["who started it", view.subtitle],
      ["how it ended", view.outcome],
      ["Plan", view.stage("plan")],
      ["Tests", view.stage("tests")],
      ["Report", view.stage("report")],
      ["Run again", view.again],
      ["GitHub", view.gitHub],
      ["how many passed", view.count("passed")],
      ["how many failed", view.count("failed")],
      ["Console output", view.output],
      ["its facts", view.facts],
      ["a file it left", view.file],
    ]);

    await press(view.output, "up");
    await seeWhole("the output", log, log.found, [
      ["the job", log.job.box],
      ["the search", log.search],
      ["the output itself", log.text],
      ["End", log.end],
    ]);
  });
});
