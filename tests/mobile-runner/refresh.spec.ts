// Pull to refresh in the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md), on every screen that loads something: pulling
// down at the top loads it again, and scrolling down and back up never does
// (framework/mobile/pullToRefresh.ts says how that is seen).

// The check; the app on a runner of the test's own; the result block; the
// screens.
import { expectOnlyPullsRefresh } from "../../framework/mobile/pullToRefresh";
import {
  openRunner,
  pressLine,
  signInToRunner,
} from "../../framework/mobile/runnerApp";
import { expected } from "../../framework/mobile/resultBlock";
import {
  RunScreen,
  RunViewScreen,
} from "../../framework/mobile/runnerScreens/RunScreens";
import { RunnerTabs } from "../../framework/mobile/runnerScreens/RunnerTabs";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const run = new RunScreen();
const view = new RunViewScreen();

describe("Pull to refresh in the Test Runner app", () => {
  it("on the five tabs that load something, a pull at the top refreshes and a scroll never does", async () => {
    expected(
      "on Run, History, Reports, Triage and the Dashboard, scrolling down and back asks the runner for nothing, and a pull at the top asks exactly once",
    );
    const runner = await openRunner();
    await signInToRunner(await runner.api.signUp("phone-user"));
    await expectOnlyPullsRefresh(runner.relay, [
      {
        what: "Run",
        list: "flow-list",
        address: "/api/flows",
        // With a category open, so the list is longer than the screen.
        open: async () => {
          await tabs.open("run");
          await run.openFunctional();
        },
      },
      {
        what: "History",
        list: "history-list",
        address: "/api/runs",
        open: () => tabs.open("history"),
      },
      {
        what: "Reports",
        list: "reports-page",
        address: "/api/reports",
        open: async () => {
          await tabs.open("reports");
          await $("id=report-pass-rate").waitForDisplayed();
        },
      },
      {
        what: "Triage",
        list: "triage-page",
        address: "/api/reports",
        open: () => tabs.open("triage"),
      },
      {
        what: "Dashboard",
        list: "dashboard-page",
        address: "/api/dashboard",
        open: () => tabs.open("dashboard"),
      },
    ]);
  });

  it("on a run, its console output and Users, a pull at the top refreshes and a scroll never does", async () => {
    expected(
      "on a past run's screen, its console output and a Users list longer than the screen, scrolling down and back asks for nothing, and a pull at the top asks exactly once",
    );
    // Enough accounts to scroll. A runner takes 8 sign-ups from one address, so
    // this one trusts its proxy, and each person comes from their own address.
    const runner = await openRunner({ TR_TRUST_PROXY: "true" });
    for (let person = 1; person <= 14; person += 1) {
      await runner.api.signUp(`person-${person}`, {
        from: `192.0.2.${person}`,
      });
    }
    const past = await runner.api.pastRun(
      runner.admin,
      "group-regression",
      "failed",
    );
    await signInToRunner(runner.admin);
    await tabs.open("history");
    await expectOnlyPullsRefresh(runner.relay, [
      {
        what: "a run",
        list: "run-view-page",
        address: `/api/runs/${past.id}`,
        open: async () => {
          await pressLine(`run-${past.runNumber}`);
          await view.resultsDrawn();
        },
      },
      {
        what: "its output",
        list: "log-text",
        address: `/api/runs/${past.id}/logs`,
        open: async () => {
          await pressLine("log-open");
          await $("id=log-job").waitForDisplayed();
        },
      },
      {
        what: "Users",
        list: "users-page",
        address: "/api/users",
        // Back to the tabs first, then through Settings.
        open: async () => {
          await driver.back();
          await $("id=panel-run-view").waitForDisplayed();
          await driver.back();
          await tabs.open("settings");
          await pressLine("settings-users");
          await $("id=user-the-admin").waitForDisplayed();
        },
      },
    ]);
  });
});
