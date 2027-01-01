// Sanity for the Test Runner app's screens about runs: the Dashboard, Run, Run
// options, the "Run this?" sheet, History, a run and its console output.
//
// Every button, drop-down, choice and line is pressed, and each does what it says.
// A refusal is never here: those are in tests/mobile-runner/functional/negative.

// A press, scrolling and the keyboard; the app on a runner of the test's own;
// looking at a screen; the result block; the shared steps; the screens.
import {
  hideKeyboardIfShown,
  press,
  scrollTo,
} from "../../../framework/mobile/android";
import { choose, isOpen, type AnyPage } from "../../../framework/mobile/look";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../../framework/mobile/resultBlock";
import {
  openRunner,
  signInToRunner,
} from "../../../framework/mobile/runnerApp";
import {
  openOutput,
  startFromDashboard,
} from "../../../framework/mobile/runner/steps";
import { DashboardPage } from "../../../framework/mobile/runner/pom/DashboardPage";
import { HistoryPage } from "../../../framework/mobile/runner/pom/HistoryPage";
import { LogPage } from "../../../framework/mobile/runner/pom/LogPage";
import { OptionsPage } from "../../../framework/mobile/runner/pom/OptionsPage";
import { ReportsPage } from "../../../framework/mobile/runner/pom/ReportsPage";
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
const reports = new ReportsPage();
const view = new RunViewPage();
const log = new LogPage();

// A run that takes minutes, so it is still going when it is stopped.
const SLOW = { TR_STUB_STEP_MS: "60000" };

describe("Sanity: the Test Runner app's screens about runs", () => {
  it("the Dashboard: every number, link and line opens the screen behind it", async () => {
    expected(
      "Runs, Running now and All runs open History, Passed opens Reports, Things to run and All suites open Run, a suite opens its sheet, a recent run opens its own screen; Back returns to the Dashboard each time",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    const past = await runner.api.pastRun(user, "group-sanity", "passed");
    await signInToRunner(user);
    const lines: [string, () => AnyPage["page"], AnyPage][] = [
      ["Runs", () => dashboard.runsTile, history],
      ["Passed", () => dashboard.passedTile, reports],
      ["Running now", () => dashboard.runningTile, history],
      ["Things to run", () => dashboard.thingsToRunTile, run],
      ["All suites", () => dashboard.allSuites, run],
      ["All runs", () => dashboard.allRuns, history],
      ["a recent run", () => dashboard.run(past.runNumber), view],
    ];
    for (const [name, line, screen] of lines) {
      await step(`${name} opens its screen, and Back returns`, async () => {
        await press(line());
        await isOpen(`the screen behind ${name}`, screen);
        await tabs.back.click();
        await isOpen("the Dashboard", dashboard);
      });
    }
    await step("a suite opens its sheet, and Not now closes it", async () => {
      await press(dashboard.suite("group-smoke"), "up");
      await expect(sheet.title).toHaveText("Run Smoke Test?", {
        message: "the sheet names the suite",
      });
      await sheet.notNow.click();
      await expect(sheet.page).not.toBeExisting({
        message: "Not now closes the sheet",
      });
    });
  });

  it("Run: the levels, Type, the search, a category and Run options work", async () => {
    expected(
      "each level is marked when pressed; Python leaves as many suites as the runner has, and Clear brings them all back; a search finds a suite, and its x empties it; Functional opens and closes in place; Run options opens its screen",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    const { flows } = await runner.api.read<{
      flows: { kind: string; runner: string }[];
    }>(user, "/api/flows");
    const suites = flows.filter((flow) => flow.kind === "group");
    await signInToRunner(user);
    await tabs.open("run");
    await isOpen("Run", run);
    await step("each level is marked when it is pressed", async () => {
      await choose("Pages", run.level("spec"));
      await expect(run.category("bank-screens")).toBeDisplayed({
        message: "Pages lists the bank's screens",
      });
      await choose("Single checks", run.level("suite"));
      await choose("Suites", run.level("group"));
      await expect(run.category("functional")).toBeDisplayed({
        message: "Suites lists its own categories",
      });
    });
    await step("Type: pick Python, then Clear", async () => {
      const python = suites.filter((flow) => flow.runner === "pytest").length;
      fact("Python suites", python);
      await run.type.pick("type:python");
      await expect(run.found).toHaveText(
        `${python} of ${suites.length} suites`,
        {
          message: "the list has the runner's Python suites",
        },
      );
      await run.clear.click();
      await expect(run.found).not.toBeExisting({
        message: "Clear brings every suite back",
      });
    });
    await step("search for a suite, then empty the box", async () => {
      await run.search.setValue("group-smoke");
      await expect(run.flow("group-smoke")).toBeDisplayed({
        message: "the search shows the suite",
      });
      await run.emptySearch.click();
      await expect(run.found).not.toBeExisting({
        message: "the x empties the search",
      });
      await hideKeyboardIfShown();
    });
    await step("Functional opens in place, and closes", async () => {
      await run.openFunctional();
      await run.category("functional").click();
      await expect(run.flow("group-smoke")).not.toBeExisting({
        message: "a second press closes the category",
      });
    });
    await step("Run options opens its screen, and Back returns", async () => {
      await press(run.options, "up");
      await isOpen("Run options", options);
      await tabs.back.click();
      await isOpen("Run", run);
    });
  });

  it("Run options: each choice is kept, and Reset brings the first ones back", async () => {
    expected(
      "Firefox, 2 shards, 1 retry, 4 workers and an address each show when chosen; Reset shows Chromium, Auto, 0, 2 and an empty address",
    );
    const runner = await openRunner();
    await signInToRunner(await runner.api.signUp("phone-user"));
    await tabs.open("run");
    await press(run.options);
    await isOpen("Run options", options);
    const choices = [
      ["Browser", options.browser, "firefox", "Firefox", "Chromium"],
      ["Shards", options.shards, "2", "2", "Auto"],
      ["Retries", options.retries, "1", "1", "0"],
      ["Workers", options.workers, "4", "4", "2"],
    ] as const;
    await step("the address is typed", async () => {
      await options.targetUrl.setValue("https://staging.example.com");
      await hideKeyboardIfShown();
    });
    await step("Environment opens, and the one there is stays", async () => {
      const before = await options.environment.value.getText();
      await options.environment.pick("pipeline");
      await expect(options.environment.value).toHaveText(before, {
        message: "the only environment is still chosen",
      });
    });
    for (const [name, choice, value, shown] of choices) {
      await step(`${name}: pick ${shown}`, async () => {
        await choice.pick(value);
        await expect(choice.value).toHaveText(shown, {
          message: `${name} shows what was picked`,
        });
      });
    }
    await step("Reset brings the first choices back", async () => {
      await press(options.reset);
      // From the bottom up, the way the page is scrolled.
      for (const [name, choice, , , first] of [...choices].reverse()) {
        await expect(await scrollTo(choice.value, "up")).toHaveText(first, {
          message: `${name} is as it was at first`,
        });
      }
      await expect(await scrollTo(options.targetUrl, "up")).not.toHaveText(
        "https://staging.example.com",
        { message: "the address is gone" },
      );
    });
  });

  it("the run sheet: X and Not now close it, and Start run starts one run", async () => {
    expected(
      "the sheet closes with its X and with Not now and starts nothing; with a reason typed, Start run opens the run's screen, and the runner was asked to start once",
    );
    const runner = await openRunner(SLOW);
    await signInToRunner(await runner.api.signUp("phone-user"));
    const starts = () => runner.relay.count("POST", "/api/runs");
    for (const [name, close] of [
      ["the X", () => tabs.sheetClose.click()],
      ["Not now", () => sheet.notNow.click()],
    ] as const) {
      await step(`${name} closes the sheet`, async () => {
        await press(dashboard.suite("group-sanity"));
        await sheet.page.waitForDisplayed();
        await close();
        await expect(sheet.page).not.toBeExisting({
          message: `${name} closes the sheet`,
        });
      });
    }
    expectSame(starts(), 0, "closing the sheet starts nothing");
    await step("type a reason and press Start run", async () => {
      await press(dashboard.suite("group-sanity"));
      await sheet.reason.setValue("sanity");
      await sheet.start.click();
      await isOpen("the run", view);
    });
    expectSame(starts(), 1, "Start run starts one run");
  });

  it("History: the search, Outcome and a run's line work", async () => {
    expected(
      "a search leaves the runs of one person, and its x brings all back; Cancelled leaves as many as the runner has; a run's line opens it, and Back returns",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    const runs = await runner.api.runs(user);
    const past = await runner.api.pastRun(user, "group-sanity", "passed");
    await signInToRunner(user);
    await tabs.open("history");
    await isOpen("History", history);
    const all = `${runs.length} runs, newest first`;
    const some = (few: number) => `${few} of ${runs.length} runs`;
    await step("search for a person, then empty the box", async () => {
      const hers = runs.filter((one) =>
        one.displayTitle.endsWith("requested by maya"),
      ).length;
      await history.search.setValue("maya");
      await expect(history.count).toHaveText(some(hers), {
        message: "the search leaves that person's runs",
      });
      await history.emptySearch.click();
      await expect(history.count).toHaveText(all, {
        message: "the x brings every run back",
      });
      await hideKeyboardIfShown();
    });
    await step("Outcome: pick Cancelled, then all", async () => {
      const stopped = runs.filter((one) => one.outcome === "cancelled").length;
      await history.outcome.pick("cancelled");
      await expect(history.count).toHaveText(some(stopped), {
        message: "only the cancelled runs are left",
      });
      await history.outcome.pick("");
      await expect(history.count).toHaveText(all, {
        message: "All runs brings every run back",
      });
    });
    await step("a run's line opens it, and Back returns", async () => {
      await press(history.run(past.runNumber));
      await isOpen("the run", view);
      await tabs.back.click();
      await isOpen("History", history);
    });
  });

  it("a run: Cancel run, Run again and Console output work", async () => {
    expected(
      "Cancel run cancels the run that is going; Run again asks first, and Not now closes it; Console output opens its screen, and Back returns; GitHub is off on a runner that only pretends",
    );
    const runner = await openRunner(SLOW);
    await signInToRunner(await runner.api.signUp("phone-user"));
    await startFromDashboard("group-sanity");
    await step("Cancel run cancels it", async () => {
      await view.cancel.click();
      await view.becomes("Cancelled");
    });
    await step("Run again asks first, and Not now closes it", async () => {
      await press(view.again);
      await expect(sheet.title).toHaveText("Run Sanity Test?", {
        message: "the sheet asks about the same suite",
      });
      await sheet.notNow.click();
      await expect(sheet.page).not.toBeExisting({
        message: "Not now closes the sheet",
      });
    });
    await expect(view.gitHub).toBeDisabled({
      message: "a pretend run has no page on GitHub to open",
    });
    await step("Console output opens, and Back returns", async () => {
      await press(view.output);
      await isOpen("the output", log);
      await tabs.back.click();
      await isOpen("the run", view);
    });
  });

  it("Console output: the job, the search and End work", async () => {
    expected(
      "picking Plan shows Plan; End shows the last line; a search counts its matches, the arrow goes to the second, and the x empties it",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    const past = await runner.api.pastRun(user, "group-sanity", "passed");
    const jobs = await runner.api.logs(user, past.id);
    const plan = jobs.find((job) => job.name === "Plan")!;
    await signInToRunner(user);
    await openOutput(past.runNumber);
    const shown = await log.job.value.getText();
    const tests = jobs.find((job) => job.name === shown)!;
    await step("press End; the last line shows", async () => {
      await log.end.click();
      await expect(log.lastLine).toBeDisplayed({
        message: "End goes to the last line",
      });
    });
    await step("search, go to the next match, empty the box", async () => {
      const word = "check";
      const matches = tests.text.toLowerCase().split(word).length - 1;
      await log.search.setValue(word);
      await expect(log.found).toHaveText(`1/${matches}`, {
        message: "the search counts every match",
      });
      await log.next.click();
      await expect(log.found).toHaveText(`2/${matches}`, {
        message: "the arrow goes to the second match",
      });
      await log.emptySearch.click();
      await expect(log.found).not.toBeExisting({
        message: "the x empties the search",
      });
      await hideKeyboardIfShown();
    });
    await step("pick another job", async () => {
      await log.job.pick(String(plan.id));
      await expect(log.job.value).toHaveText("Plan", {
        message: "the job picked is shown",
      });
    });
  });
});
