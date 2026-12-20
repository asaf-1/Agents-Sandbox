// Going back in the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md), from every screen and both ways: Android's own
// Back, and the round button at the top left. Back goes to the screen the
// person came from; on a sheet it only closes the sheet; on the Dashboard it
// leaves the app.

// The app on a runner of the test's own; the result block; the screens.
import {
  openApp,
  openRunner,
  pressLine,
  runnerInFront,
  signInToRunner,
} from "../../framework/mobile/runnerApp";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../framework/mobile/resultBlock";
import { RunViewScreen } from "../../framework/mobile/runnerScreens/RunScreens";
import {
  RunnerTabs,
  TAB_NAMES,
} from "../../framework/mobile/runnerScreens/RunnerTabs";

// The tabs, what every screen has, and a run's screen, found by their testIDs.
const tabs = new RunnerTabs();
const view = new RunViewScreen();

// The two ways back, with their names.
const WAYS: [string, () => Promise<unknown>][] = [
  ["Android's Back", () => driver.back()],
  ["the round Back button", () => tabs.back.click()],
];

// Opens a screen from another one and comes back, both ways.
async function inAndBack(
  what: string,
  open: () => Promise<unknown>,
  screen: string,
  from: string,
): Promise<void> {
  for (const [way, back] of WAYS) {
    await step(`${what}, then ${way} returns to ${from}`, async () => {
      await open();
      await expect($(`id=${screen}`)).toBeDisplayed({
        message: `${what} opens ${screen}`,
      });
      await back();
      await expect($(`id=${from}`)).toBeDisplayed({
        message: `${way} from ${screen} returns to ${from}`,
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
        `panel-${name}`,
        "panel-dashboard",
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
    const line = `run-${past.runNumber}`;
    await signInToRunner(runner.admin);

    await inAndBack(
      "open a run from the Dashboard",
      () => pressLine(line),
      "panel-run-view",
      "panel-dashboard",
    );
    await tabs.open("history");
    await inAndBack(
      "open a run from History",
      () => pressLine(line),
      "panel-run-view",
      "panel-history",
    );
    await step("open the run again", async () => {
      await pressLine(line);
      await view.resultsDrawn();
    });
    await inAndBack(
      "open its console output",
      () => pressLine("log-open"),
      "panel-log",
      "panel-run-view",
    );
    await step("back to the tabs", async () => {
      await driver.back();
      await tabs.open("run");
    });
    await inAndBack(
      "open Run options",
      () => pressLine("options-open"),
      "panel-options",
      "panel-run",
    );
    await tabs.open("settings");
    await inAndBack(
      "open Users",
      () => pressLine("settings-users"),
      "panel-users",
      "panel-settings",
    );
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
      line: string,
      sheet: string,
      over: string,
    ) => {
      const closings: [string, () => Promise<unknown>][] = [
        ["Back", () => driver.back()],
        ["its X", () => $("id=sheet-close").click()],
      ];
      for (const [way, close] of closings) {
        await step(`${what}: ${way} closes it, over ${over}`, async () => {
          await pressLine(line);
          await expect($(`id=${sheet}`)).toBeDisplayed({
            message: `${line} opens ${sheet}`,
          });
          await close();
          await expect($(`id=${over}`)).toBeDisplayed({
            message: `${way} closes ${sheet} and shows ${over} again`,
          });
          await expect($(`id=${sheet}`)).not.toBeExisting({
            message: `${sheet} is gone`,
          });
        });
      }
    };
    await openAndClose(
      "'Run this?'",
      "flow-group-sanity",
      "run-confirm",
      "panel-dashboard",
    );
    await tabs.open("run");
    await openAndClose(
      "the Type dropdown",
      "flow-pick",
      "flow-pick-sheet",
      "panel-run",
    );
    await tabs.open("settings");
    await openAndClose(
      "'Runs go to'",
      "runs-go-to",
      "runs-go-to-sheet",
      "panel-settings",
    );
    await pressLine("settings-users");
    await $("id=user-the-admin").waitForDisplayed();
    await openAndClose(
      "an account's sheet",
      "user-a-plain-user",
      "user-sheet",
      "panel-users",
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
      await expect(tabs.dashboardRuns).toBeDisplayed({
        message: "the app comes back on the Dashboard, still signed in",
      });
    });
  });
});
