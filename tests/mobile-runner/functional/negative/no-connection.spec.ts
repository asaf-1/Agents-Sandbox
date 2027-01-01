// The test runner's phone app when the runner can't be reached (Part 3 of
// md/plans/runner-app-plan.md): it says so plainly, keeps what it was showing,
// and works again once the connection is back.
//
// How the line is cut: the phone reaches this test's runner through a relay of
// the test's own (framework/mobile/relay.ts), which drops every open
// connection and takes no new one.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import {
  closeRunnerApp,
  openApp,
  openRunner,
  signInToRunner,
} from "../../../../framework/mobile/runnerApp";
import { expected, fact, step } from "../../../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { SignInPage } from "../../../../framework/mobile/runner/pom/SignInPage";
import { DashboardPage } from "../../../../framework/mobile/runner/pom/DashboardPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const auth = new SignInPage();
const dashboard = new DashboardPage();

const NO_ANSWER =
  "Can't reach the test runner. Check your connection and try again.";

describe("The Test Runner app with no connection", () => {
  it("while signed in it says it can't reach the runner, keeps its numbers, and Refresh works again after", async () => {
    expected(
      "with the line cut, Refresh on the Dashboard says it can't reach the runner and the numbers stay; with the line back, Refresh alone shows a run started from the computer",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    await signInToRunner(user);
    const before = await dashboard.runs.getText();
    fact("runs before", before);

    await step("cut the line and press Refresh", async () => {
      await runner.relay.cut();
      await tabs.refresh.click();
      await expect(tabs.toast).toHaveText(NO_ANSWER, {
        message: "the app says plainly that it can't reach the runner",
      });
      await expect(dashboard.runs).toHaveText(before, {
        message: "the numbers it already had stay on the screen",
      });
    });
    await step("the line is back; start a run from the computer", async () => {
      await runner.relay.open();
      await runner.api.startRun(user, "group-sanity");
      await expect(dashboard.runs).toHaveText(before, {
        message: "the app does not know about it yet",
      });
    });
    await step("press Refresh; the Dashboard counts the new run", async () => {
      await tabs.refresh.click();
      await expect(dashboard.runs).toHaveText(String(Number(before) + 1), {
        message: "Refresh works again once the runner can be reached",
      });
    });
  });

  it("opened with no connection it says so on Sign in, and signing in works once it is back", async () => {
    expected(
      "the app opens on Sign in with 'Can't reach the test runner…'; with the line back, signing in shows the Dashboard",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    await step("close the app, cut the line, open the app", async () => {
      await closeRunnerApp();
      await runner.relay.cut();
      await openApp();
      await expect(auth.error).toHaveText(NO_ANSWER, {
        message: "Sign in says why nothing loads",
      });
    });
    await step("the line is back", async () => {
      await runner.relay.open();
    });
    await signInToRunner(user);
  });
});
