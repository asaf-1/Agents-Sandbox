// Sanity for what is around every screen of the Test Runner app: the six tabs,
// Back, Refresh, and the line that shows what is running.
//
// Every one is pressed, and does what it says.

// The app on a runner of the test's own; looking at a screen; the result block;
// each tab's screen; the screens.
import { choose, isOpen } from "../../../framework/mobile/look";
import { expected, step } from "../../../framework/mobile/resultBlock";
import {
  openRunner,
  signInToRunner,
} from "../../../framework/mobile/runnerApp";
import { TAB_SCREENS } from "../../../framework/mobile/runner/steps";
import { RunViewPage } from "../../../framework/mobile/runner/pom/RunViewPage";
import {
  RunnerTabs,
  TAB_NAMES,
} from "../../../framework/mobile/runner/pom/shell/RunnerTabs";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const view = new RunViewPage();

describe("Sanity: what is around every screen of the Test Runner app", () => {
  it("the six tabs, Back, Refresh and the running line work", async () => {
    expected(
      "each tab opens its own screen and is marked; Back returns to the tab before; after a run is started from the computer, Refresh asks the runner and the running line shows; pressing the line opens that run",
    );
    // A run that takes minutes, so it is still going when its line is pressed.
    const runner = await openRunner({ TR_STUB_STEP_MS: "60000" });
    const user = await runner.api.signUp("phone-user");
    await signInToRunner(user);

    await step("each tab opens its own screen and is marked", async () => {
      for (const name of [...TAB_NAMES].reverse()) {
        await choose(`the ${name} tab`, tabs.tab(name));
        await isOpen(name, TAB_SCREENS[name]);
      }
    });
    await step("Back returns to the tab before", async () => {
      await tabs.open("run");
      await tabs.back.click();
      await isOpen("the Dashboard", TAB_SCREENS.dashboard);
    });
    await step("Refresh asks the runner again", async () => {
      await expect(tabs.running).not.toBeExisting({
        message: "nothing is running yet",
      });
      await runner.api.startRun(user, "group-sanity");
      const before = runner.relay.count("GET", "/api/dashboard");
      await tabs.refresh.click();
      await driver.waitUntil(
        () => runner.relay.count("GET", "/api/dashboard") > before,
        { timeoutMsg: "Refresh did not ask the runner" },
      );
    });
    await step("the running line opens the run", async () => {
      await expect(tabs.running).toBeDisplayed({
        message: "the line shows that a run is going",
      });
      await tabs.running.click();
      await isOpen("the run", view);
      await expect(tabs.title).toHaveText("Sanity Test", {
        message: "it is the run that is going",
      });
    });
  });
});
