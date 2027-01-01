// A new person in the Test Runner app, from the invite code to coming back
// another day (Asaf, 2026-12-20: "the create new user e2e workflow and other
// scenarios"). The runner is set up like the live one: only invited people. The
// same on the website:
// tests/runner/functional/positive/runner-new-user.spec.ts. Accounts that last
// through a restart: kept-accounts.spec.ts. The form filled in wrong:
// new-user-negative.spec.ts.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import { press, scrollTo } from "../../../../framework/mobile/android";
import {
  closeRunnerApp,
  openApp,
  openRunner,
  signInToRunner,
  textOnScreen,
} from "../../../../framework/mobile/runnerApp";
import { RUNNER_PASSWORD } from "../../../../framework/mobile/runnerApi";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../../../framework/mobile/resultBlock";
import {
  createAccount,
  startFromDashboard,
} from "../../../../framework/mobile/runner/steps";
import { RunnerTabs } from "../../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { SignInPage } from "../../../../framework/mobile/runner/pom/SignInPage";
import { DashboardPage } from "../../../../framework/mobile/runner/pom/DashboardPage";
import { HistoryPage } from "../../../../framework/mobile/runner/pom/HistoryPage";
import { RunViewPage } from "../../../../framework/mobile/runner/pom/RunViewPage";
import { SettingsPage } from "../../../../framework/mobile/runner/pom/SettingsPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const auth = new SignInPage();
const dashboard = new DashboardPage();
const history = new HistoryPage();
const view = new RunViewPage();
const settings = new SettingsPage();

// The invite code, and a runner for invited people only.
const INVITE = "an-invite-code-for-one-phone-test";
const INVITED_ONLY = {
  TR_SIGNUP_MODE: "invite",
  TR_INVITE_CODE: INVITE,
  TR_STUB_STEP_MS: "400",
};

describe("A new person in the Test Runner app", () => {
  it("creates an account with the invite code, runs a suite, signs out, and finds the run again", async () => {
    expected(
      "signed in at once, a plain user; Smoke Test runs to Passed; the app closed and opened again is still signed in; after signing out a wrong password is refused, and the right one shows the same run in History, started in their name",
    );
    const runner = await openRunner(INVITED_ONLY);
    await step("create the account", async () => {
      await auth.createTab.click();
      await createAccount({
        username: "dana",
        password: RUNNER_PASSWORD,
        invite: INVITE,
      });
      await expect(dashboard.runs).toBeDisplayed({
        message: "signed in at once, on the Dashboard",
      });
      await dashboard.suite("group-smoke").waitForDisplayed();
    });
    await startFromDashboard("group-smoke");
    await view.becomes("Passed");
    const [made] = await runner.api.runs(runner.admin);
    fact("her run", made.displayTitle);
    expectSame(
      made.displayTitle.includes("dana"),
      true,
      "the run was started in her name",
    );

    await step("close the app and open it again", async () => {
      await closeRunnerApp();
      await openApp();
      await tabs.open("settings");
      await expect(textOnScreen("dana")).toBeDisplayed({
        message: "still signed in",
      });
      await expect(settings.role).toHaveText("User", {
        message: "a plain user",
      });
    });
    await step("sign out; a wrong password is refused", async () => {
      await press(settings.signOut);
      await expect(auth.page).toBeDisplayed({ message: "back on Sign in" });
      const wrong = `${RUNNER_PASSWORD}-wrong`;
      const answer = await runner.api.answerTo("/api/login", {
        username: "dana",
        password: wrong,
      });
      await auth.signIn("dana", wrong);
      await expect(auth.error).toHaveText(answer.message, {
        message: "the app shows the runner's own message",
      });
    });
    await signInToRunner({
      username: "dana",
      password: RUNNER_PASSWORD,
      role: "user",
      cookie: "",
    });
    await step("her run is in History", async () => {
      await tabs.open("history");
      await expect(await scrollTo(history.run(made.runNumber))).toBeDisplayed({
        message: "the run she started is listed",
      });
    });
  });
});
