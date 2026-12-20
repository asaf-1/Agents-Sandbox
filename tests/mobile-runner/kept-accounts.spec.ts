// Accounts that last (Part 6 of md/plans/runner-app-plan.md): on a runner that
// keeps its accounts in a database, an account made in the phone app is still
// there, and still signed in, after the runner restarts; and one account works in
// the app and on the website alike.
//
// The database is a real Postgres of this test's own, inside the test
// (framework/helpers/pgliteServer.ts), never Neon. The restart is a real one: the
// runner's process ends, and another one starts with only that database.

// A database of the test's own.
import { PgliteServer } from "../../framework/helpers/pgliteServer";
// The app on a runner of the test's own; the calls from the computer; the
// result block; the screens.
import {
  changeRunner,
  closeRunnerApp,
  openApp,
  openRunner,
  pressLine,
  signInToRunner,
  textOnScreen,
} from "../../framework/mobile/runnerApp";
import { RUNNER_PASSWORD } from "../../framework/mobile/runnerApi";
import { expected, expectSame, step } from "../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../framework/mobile/runnerScreens/RunnerTabs";
import { SignInScreen } from "../../framework/mobile/runnerScreens/SignInScreen";

// The screens, found by their testIDs, and the invite code.
const auth = new SignInScreen();
const tabs = new RunnerTabs();
const INVITE = "an-invite-code-for-one-phone-test";

describe("Accounts that last, in the Test Runner app", () => {
  it("an account made in the app is still signed in after the runner restarts, and works on the website; one made on the website works in the app", async () => {
    expected(
      "Create account with the invite code opens the Dashboard; the runner restarts: Refresh works, and the app closed and opened again shows the same person; the website's sign-in takes the new account; after signing out, an account made on the website signs in",
    );
    const database = await PgliteServer.start();
    const settings = {
      TR_DATABASE_URL: database.url,
      TR_SIGNUP_MODE: "invite",
      TR_INVITE_CODE: INVITE,
    };
    try {
      const runner = await openRunner(settings);
      await step("make an account in the app", async () => {
        await auth.createTab.click();
        await auth.newUsername.setValue("phone-person");
        await auth.newPassword.setValue(RUNNER_PASSWORD);
        await auth.invite.setValue(INVITE);
        await auth.create.click();
        await expect(tabs.dashboardRuns).toBeDisplayed({
          message: "the new account is signed in",
        });
      });
      // The website calls the same address to sign up.
      const webPerson = await runner.api.signUp("web-person", {
        inviteCode: INVITE,
      });

      const restarted = await changeRunner(settings);
      await step("after the restart, still signed in", async () => {
        const before = restarted.relay.count("GET", "/api/dashboard");
        await tabs.refresh.click();
        await driver.waitUntil(
          () => restarted.relay.count("GET", "/api/dashboard") > before,
          { timeoutMsg: "Refresh did not reach the restarted runner" },
        );
        await expect(auth.page).not.toBeExisting({
          message: "the restarted runner knows the person",
        });
        await closeRunnerApp();
        await openApp();
        await tabs.open("settings");
        await expect(textOnScreen("phone-person")).toBeDisplayed({
          message: "opened again, the app shows the same person",
        });
      });

      await step("the website takes the account made in the app", async () => {
        const answer = await restarted.api.answerTo("/api/login", {
          username: "phone-person",
          password: RUNNER_PASSWORD,
        });
        expectSame(answer.status, 200, "the sign-in is accepted");
      });
      await step("sign out of the app", async () => {
        await pressLine("signout-button");
        await expect(auth.page).toBeDisplayed({ message: "back on Sign in" });
      });
      // An account made on the website signs in to the app.
      await signInToRunner(webPerson);
    } finally {
      await database.stop();
    }
  });
});
