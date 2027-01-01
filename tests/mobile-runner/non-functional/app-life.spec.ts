// The test runner's phone app leaving and coming back (Part 3 of
// md/plans/runner-app-plan.md): sent to the background it comes back on the same
// screen, and closed completely it opens still signed in, because the runner's
// cookie lasts hours and the phone keeps it.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import { pressHome } from "../../../framework/mobile/android";
import {
  closeRunnerApp,
  openApp,
  openRunner,
  runnerInFront,
  signInToRunner,
  textOnScreen,
} from "../../../framework/mobile/runnerApp";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { DashboardPage } from "../../../framework/mobile/runner/pom/DashboardPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const dashboard = new DashboardPage();

describe("The Test Runner app leaving and coming back", () => {
  it("sent to the background with Home, it comes back on the same screen, signed in", async () => {
    expected(
      "on History, Android's Home button hides the app; opened again it shows History, still signed in",
    );
    const runner = await openRunner();
    await signInToRunner(await runner.api.signUp("phone-user"));
    await tabs.open("history");
    await step("press Android's Home button; the app is hidden", async () => {
      await pressHome();
      await driver.waitUntil(async () => !(await runnerInFront()), {
        timeoutMsg: "the app stayed in front after Home",
      });
    });
    await step("open the app again; History is still there", async () => {
      await openApp();
      await expect(tabs.panel("history")).toBeDisplayed({
        message: "the app comes back on History",
      });
    });
  });

  it("closed completely and opened again, the same person is still signed in", async () => {
    expected(
      "after the app is closed and opened again the Dashboard shows without a new sign-in, and Settings shows the same name",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    await signInToRunner(user);
    await step("close the app completely", async () => {
      await closeRunnerApp();
      await driver.waitUntil(async () => !(await runnerInFront()), {
        timeoutMsg: "the app never closed",
      });
    });
    await step("open it again; the same person is signed in", async () => {
      await openApp();
      await expect(dashboard.runs).toBeDisplayed({
        message: "the session survives closing the app",
      });
      await tabs.open("settings");
      await expect(textOnScreen(user.username)).toBeDisplayed({
        message: "it is the same person",
      });
    });
  });
});
