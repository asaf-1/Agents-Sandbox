// Pull to refresh in the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md), on every screen that loads something: pulling
// down at the top loads it again, and scrolling down and back up never does
// (framework/mobile/pullToRefresh.ts says how that is seen).

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import { press, testIDOf } from "../../../framework/mobile/android";
import { expectOnlyPullsRefresh } from "../../../framework/mobile/pullToRefresh";
import {
  openRunner,
  signInToRunner,
} from "../../../framework/mobile/runnerApp";
import { expected } from "../../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { DashboardPage } from "../../../framework/mobile/runner/pom/DashboardPage";
import { RunPage } from "../../../framework/mobile/runner/pom/RunPage";
import { HistoryPage } from "../../../framework/mobile/runner/pom/HistoryPage";
import { RunViewPage } from "../../../framework/mobile/runner/pom/RunViewPage";
import { LogPage } from "../../../framework/mobile/runner/pom/LogPage";
import { ReportsPage } from "../../../framework/mobile/runner/pom/ReportsPage";
import { TriagePage } from "../../../framework/mobile/runner/pom/TriagePage";
import { SettingsPage } from "../../../framework/mobile/runner/pom/SettingsPage";
import { UsersPage } from "../../../framework/mobile/runner/pom/UsersPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const dashboard = new DashboardPage();
const run = new RunPage();
const history = new HistoryPage();
const view = new RunViewPage();
const log = new LogPage();
const reports = new ReportsPage();
const triage = new TriagePage();
const settings = new SettingsPage();
const users = new UsersPage();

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
        list: await testIDOf(run.list),
        address: "/api/flows",
        // With a category open, so the list is longer than the screen.
        open: async () => {
          await tabs.open("run");
          await run.openFunctional();
        },
      },
      {
        what: "History",
        list: await testIDOf(history.list),
        address: "/api/runs",
        open: () => tabs.open("history"),
      },
      {
        what: "Reports",
        list: await testIDOf(reports.list),
        address: "/api/reports",
        open: async () => {
          await tabs.open("reports");
          await reports.passRateTile.waitForDisplayed();
        },
      },
      {
        what: "Triage",
        list: await testIDOf(triage.list),
        address: "/api/reports",
        open: () => tabs.open("triage"),
      },
      {
        what: "Dashboard",
        list: await testIDOf(dashboard.list),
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
        list: await testIDOf(view.list),
        address: `/api/runs/${past.id}`,
        open: async () => {
          await press(history.run(past.runNumber));
          await view.resultsDrawn();
        },
      },
      {
        what: "its output",
        list: await testIDOf(log.text),
        address: `/api/runs/${past.id}/logs`,
        open: async () => {
          await press(view.output);
          await log.job.box.waitForDisplayed();
        },
      },
      {
        what: "Users",
        list: await testIDOf(users.list),
        address: "/api/users",
        // Back to the tabs first, then through Settings.
        open: async () => {
          await driver.back();
          await view.page.waitForDisplayed();
          await driver.back();
          await tabs.open("settings");
          await press(settings.users);
          await users.person("the-admin").waitForDisplayed();
        },
      },
    ]);
  });
});
