// Starting a run in the test runner's phone app and watching it end by itself
// (Part 3 of md/plans/runner-app-plan.md): one that passes, and one whose tests
// fail. The runs are pretend: the test's own runner has a stub for GitHub.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import { press, scrollTo } from "../../../../framework/mobile/android";
import {
  openRunner,
  scrollToText,
  signInToRunner,
} from "../../../../framework/mobile/runnerApp";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../../../framework/mobile/resultBlock";
import { startFromDashboard } from "../../../../framework/mobile/runner/steps";
import { RunnerTabs } from "../../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { RunSheet } from "../../../../framework/mobile/runner/pom/shell/RunSheet";
import { RunPage } from "../../../../framework/mobile/runner/pom/RunPage";
import { RunViewPage } from "../../../../framework/mobile/runner/pom/RunViewPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const sheet = new RunSheet();
const run = new RunPage();
const view = new RunViewPage();

describe("Starting a run in the Test Runner app", () => {
  it("a suite picked on Run starts after the question, and its screen goes to Passed by itself", async () => {
    expected(
      "Functional opens in place; Sanity Test's sheet says its number of tests; after Start run the screen shows it going, then Passed with every stage done, and the runner has the run in this user's name",
    );
    // Three seconds a stage: long enough to see it going.
    const runner = await openRunner({ TR_STUB_STEP_MS: "3000" });
    const user = await runner.api.signUp("phone-user");
    await signInToRunner(user);
    const { flows } = await runner.api.read<{
      flows: { id: string; testCount: number }[];
    }>(user, "/api/flows");
    const tests = flows.find((flow) => flow.id === "group-sanity")!.testCount;

    await step("on Run, open Functional and press Sanity Test", async () => {
      await tabs.open("run");
      await expect(run.flow("group-sanity")).not.toBeExisting({
        message: "the suites are hidden until their category is opened",
      });
      await run.openFunctional();
      await press(run.flow("group-sanity"));
    });
    await step("the sheet asks first, with the facts", async () => {
      await expect(sheet.title).toHaveText("Run Sanity Test?", {
        message: "the sheet names what is about to run",
      });
      await expect(sheet.tests).toHaveText(`${tests} tests`, {
        message: "the sheet says how many tests it has",
      });
    });
    await step("type a reason and press Start run", async () => {
      await sheet.reason.setValue("checking the phone app");
      await sheet.start.click();
      await expect(view.cancel).toBeDisplayed({
        message: "the run's screen opens with the run still going",
      });
    });
    await step("it goes to Passed with nothing pressed", async () => {
      await view.becomes("Passed");
      await expect(view.stage("plan")).toHaveText("Done", {
        message: "Plan is done",
      });
      await expect(view.stage("tests")).toHaveText("Tests passed", {
        message: "the tests passed",
      });
      await expect(view.stage("report")).toHaveText("Report ready", {
        message: "the report is ready",
      });
      await view.resultsDrawn();
      await expect(await scrollTo(view.count("passed"))).toHaveText(
        String(tests),
        {
          message: "every test of the suite passed",
        },
      );
      await expect(view.again).toBeDisplayed({
        message: "Run again takes the place of Cancel run",
      });
    });

    // The runner's own list: this run, in this user's name.
    const [newest] = await runner.api.runs(user);
    fact("on the runner", `${newest.displayTitle}: ${newest.outcome}`);
    expectSame(newest.outcome, "passed", "the runner says the run passed too");
    const parts = newest.displayTitle.split(" · ");
    expectSame(parts[0], "group-sanity", "the run is of the suite picked");
    expectSame(
      parts[parts.length - 1],
      "requested by phone-user",
      "the run is in the name of who started it",
    );
  });

  it("a suite whose tests fail goes to Failed by itself and names the tests that failed", async () => {
    expected(
      "the screen goes to Failed with as many failed tests as the runner's results, and names each of them with its file and line",
    );
    const runner = await openRunner({ TR_STUB_FAIL: "group-sanity" });
    const user = await runner.api.signUp("phone-user");
    await signInToRunner(user);
    await startFromDashboard("group-sanity");
    await step("it goes to Failed with nothing pressed", async () => {
      await view.becomes("Failed");
      await expect(view.stage("tests")).toHaveText("Tests failed", {
        message: "the Tests stage says they failed",
      });
    });

    // The runner's own results for this run.
    const [newest] = await runner.api.runs(user);
    const results = await runner.api.read<{
      failed: number;
      failures: { title: string; file: string; line: number }[];
    }>(user, `/api/runs/${newest.id}/results`);
    fact("failed", results.failures.map((one) => one.title).join(" | "));
    await step("the screen names what failed, as the runner does", async () => {
      await view.resultsDrawn();
      await expect(await scrollTo(view.count("failed"))).toHaveText(
        String(results.failed),
        { message: "the number of failed tests is the runner's" },
      );
      for (const { title, file, line } of results.failures) {
        await expect(await scrollToText(title)).toBeDisplayed({
          message: `the failed test "${title}" is named`,
        });
        await expect(await scrollToText(`${file}:${line}`)).toBeDisplayed({
          message: "with the file and the line it is in",
        });
      }
    });
  });
});
