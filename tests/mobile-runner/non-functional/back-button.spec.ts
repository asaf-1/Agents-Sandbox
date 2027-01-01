// Going back in the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md), from every screen and both ways: Android's own
// Back, and the round button at the top left. Back goes to the screen the
// person came from; on a sheet it only closes the sheet; on the Dashboard it
// leaves the app.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import { press, testIDOf } from "../../../framework/mobile/android";
import { RunSheet } from "../../../framework/mobile/runner/pom/shell/RunSheet";
import type { AnyPage } from "../../../framework/mobile/look";
import {
  openApp,
  openRunner,
  runnerInFront,
  signInToRunner,
} from "../../../framework/mobile/runnerApp";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../../framework/mobile/resultBlock";
import { TAB_SCREENS } from "../../../framework/mobile/runner/steps";
import {
  RunnerTabs,
  TAB_NAMES,
} from "../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { DashboardPage } from "../../../framework/mobile/runner/pom/DashboardPage";
import { RunPage } from "../../../framework/mobile/runner/pom/RunPage";
import { HistoryPage } from "../../../framework/mobile/runner/pom/HistoryPage";
import { RunViewPage } from "../../../framework/mobile/runner/pom/RunViewPage";
import { SettingsPage } from "../../../framework/mobile/runner/pom/SettingsPage";
import { UsersPage } from "../../../framework/mobile/runner/pom/UsersPage";
import { LogPage } from "../../../framework/mobile/runner/pom/LogPage";
import { OptionsPage } from "../../../framework/mobile/runner/pom/OptionsPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const dashboard = new DashboardPage();
const run = new RunPage();
const history = new HistoryPage();
const view = new RunViewPage();
const settings = new SettingsPage();
const users = new UsersPage();
const runThis = new RunSheet();
const log = new LogPage();
const options = new OptionsPage();

// Something on the screen.
type Shown = AnyPage["page"];

// The two ways back, with their names.
const WAYS: [string, () => Promise<unknown>][] = [
  ["Android's Back", () => driver.back()],
  ["the round Back button", () => tabs.back.click()],
];

// Opens a screen from another one and comes back, both ways.
async function inAndBack(
  what: string,
  open: () => Promise<unknown>,
  screen: AnyPage,
  from: AnyPage,
): Promise<void> {
  const [opened, before] = [
    await testIDOf(screen.page),
    await testIDOf(from.page),
  ];
  for (const [way, back] of WAYS) {
    await step(`${what}, then ${way} returns to ${before}`, async () => {
      await open();
      await expect(screen.page).toBeDisplayed({
        message: `${what} opens ${opened}`,
      });
      await back();
      await expect(from.page).toBeDisplayed({
        message: `${way} from ${opened} returns to ${before}`,
      });
    });
  }
}

describe("Going back in the Test Runner app", () => {
  it("Back from each tab returns to the tab the person came from", async () => {
    expected(
      "from each of the other five tabs both ways back show the Dashboard; after Dashboard, History, Reports, Back shows History, then the Dashboard, which has no round Back button",
    );
    const runner = await openRunner();
    await signInToRunner(await runner.api.signUp("phone-user"));
    for (const name of TAB_NAMES.filter((one) => one !== "dashboard")) {
      await inAndBack(
        `open ${name}`,
        () => tabs.tab(name).click(),
        TAB_SCREENS[name],
        dashboard,
      );
    }
    await step("two tabs deep, Back goes one at a time", async () => {
      await tabs.open("history");
      await tabs.open("reports");
      for (const name of ["history", "dashboard"] as const) {
        await driver.back();
        await expect(tabs.panel(name)).toBeDisplayed({
          message: `Back shows ${name}`,
        });
      }
    });
    await expect(tabs.back).not.toBeExisting({
      message: "the Dashboard is the first screen, so it has no Back button",
    });
  });

  it("Back from a run, its output, the run options and Users returns where each was opened", async () => {
    expected(
      "a run opened from the Dashboard and from History returns there, its console output returns to the run, Run options to Run, Users to Settings, both ways",
    );
    // The runner's administrator, because only they have Users.
    const runner = await openRunner();
    const past = await runner.api.pastRun(
      runner.admin,
      "group-sanity",
      "passed",
    );
    await signInToRunner(runner.admin);

    await inAndBack(
      "open a run from the Dashboard",
      () => press(dashboard.run(past.runNumber)),
      view,
      dashboard,
    );
    await tabs.open("history");
    await inAndBack(
      "open a run from History",
      () => press(history.run(past.runNumber)),
      view,
      history,
    );
    await step("open the run again", async () => {
      await press(history.run(past.runNumber));
      await view.resultsDrawn();
    });
    await inAndBack(
      "open its console output",
      () => press(view.output),
      log,
      view,
    );
    await step("back to the tabs", async () => {
      await driver.back();
      await tabs.open("run");
    });
    await inAndBack("open Run options", () => press(run.options), options, run);
    await tabs.open("settings");
    await inAndBack("open Users", () => press(settings.users), users, settings);
  });

  it("Back on an open sheet only closes the sheet, as its X does, and starts nothing", async () => {
    expected(
      "'Run this?', a dropdown, 'Runs go to' and an account's sheet each close with Back and with X, showing the screen they were over; no run is started",
    );
    const runner = await openRunner();
    await runner.api.signUp("a-plain-user");
    await signInToRunner(runner.admin);

    // A sheet opened and closed, by Back and by its X.
    const openAndClose = async (
      what: string,
      line: () => Shown,
      sheet: () => Shown,
      over: AnyPage,
    ) => {
      const closings: [string, () => Promise<unknown>][] = [
        ["Back", () => driver.back()],
        ["its X", () => tabs.sheetClose.click()],
      ];
      const [pressed, opened, under] = [
        await testIDOf(line()),
        await testIDOf(sheet()),
        await testIDOf(over.page),
      ];
      for (const [way, close] of closings) {
        await step(`${what}: ${way} closes it, over ${under}`, async () => {
          await press(line());
          await expect(sheet()).toBeDisplayed({
            message: `${pressed} opens ${opened}`,
          });
          await close();
          await expect(over.page).toBeDisplayed({
            message: `${way} closes ${opened} and shows ${under} again`,
          });
          await expect(sheet()).not.toBeExisting({
            message: `${opened} is gone`,
          });
        });
      }
    };
    await openAndClose(
      "'Run this?'",
      () => dashboard.suite("group-sanity"),
      () => runThis.page,
      dashboard,
    );
    await tabs.open("run");
    await openAndClose(
      "the Type dropdown",
      () => run.type.box,
      () => run.type.sheet,
      run,
    );
    await tabs.open("settings");
    await openAndClose(
      "'Runs go to'",
      () => settings.runsGoTo,
      () => settings.runsGoToSheet,
      settings,
    );
    await press(settings.users);
    await users.person("the-admin").waitForDisplayed();
    await openAndClose(
      "an account's sheet",
      () => users.person("a-plain-user"),
      () => users.sheet,
      users,
    );
    fact("runs started", runner.relay.count("POST", "/api/runs"));
    expectSame(
      runner.relay.count("POST", "/api/runs"),
      0,
      "opening and closing the sheets started no run",
    );
  });

  it("Back on the Dashboard leaves the app, which comes back signed in", async () => {
    expected(
      "Android's Back on the Dashboard hides the app; opened again it shows the Dashboard, still signed in",
    );
    const runner = await openRunner();
    await signInToRunner(await runner.api.signUp("phone-user"));
    await step("Back on the Dashboard leaves the app", async () => {
      await driver.back();
      await driver.waitUntil(async () => !(await runnerInFront()), {
        timeoutMsg: "Back on the Dashboard never left the app",
      });
    });
    await step("the app comes back signed in", async () => {
      await openApp();
      await expect(dashboard.runs).toBeDisplayed({
        message: "the app comes back on the Dashboard, still signed in",
      });
    });
  });
});
