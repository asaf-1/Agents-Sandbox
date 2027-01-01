// Sanity for the Test Runner app before anybody is signed in: Sign in, Create
// account and Update required.
//
// Every button and choice is pressed, and each does what it says. A refusal is
// never here: those are in tests/mobile-runner/functional/negative.

// A press; the app on a runner of the test's own; the accounts' password; the
// result block; the shared steps; the screens.
import { press } from "../../../framework/mobile/android";
import { isOpen } from "../../../framework/mobile/look";
import { expected, step } from "../../../framework/mobile/resultBlock";
import {
  changeRunner,
  openEmptyRunner,
  openRunner,
  signInToRunner,
} from "../../../framework/mobile/runnerApp";
import { RUNNER_PASSWORD } from "../../../framework/mobile/runnerApi";
import {
  createAccount,
  NEWER_ONLY,
} from "../../../framework/mobile/runner/steps";
import { DashboardPage } from "../../../framework/mobile/runner/pom/DashboardPage";
import { SettingsPage } from "../../../framework/mobile/runner/pom/SettingsPage";
import { SignInPage } from "../../../framework/mobile/runner/pom/SignInPage";
import { UpdatePage } from "../../../framework/mobile/runner/pom/UpdatePage";
import { RunnerTabs } from "../../../framework/mobile/runner/pom/shell/RunnerTabs";

// The screens, found by their testIDs, and the invite code.
const tabs = new RunnerTabs();
const signIn = new SignInPage();
const dashboard = new DashboardPage();
const settings = new SettingsPage();
const update = new UpdatePage();
const INVITE = "an-invite-code-for-one-phone-test";

describe("Sanity: the Test Runner app before signing in", () => {
  it("Sign in's two halves, the eye and both buttons work", async () => {
    expected(
      "each half shows its own form; the eye shows the password; Sign in opens the Dashboard; after Sign out, Create account makes one and opens it too",
    );
    const runner = await openRunner({
      TR_SIGNUP_MODE: "invite",
      TR_INVITE_CODE: INVITE,
    });
    await step("each half shows its own form", async () => {
      await signIn.createTab.click();
      await expect(signIn.invite).toBeDisplayed({
        message: "Create account asks for the invite code",
      });
      await expect(signIn.username).not.toBeExisting({
        message: "and Sign in's form is gone",
      });
      await signIn.signInTab.click();
      await expect(signIn.username).toBeDisplayed({
        message: "Sign in's form is back",
      });
    });
    await step("the eye shows the password", async () => {
      await signIn.password.setValue("seen");
      await signIn.eye.click();
      await expect(signIn.password).toHaveText("seen", {
        message: "the password shows as it was typed",
      });
      await signIn.eye.click();
    });
    await signInToRunner(runner.admin);
    await step("Sign out, then Create account makes one", async () => {
      await tabs.open("settings");
      await press(settings.signOut);
      await isOpen("Sign in", signIn);
      await signIn.createTab.click();
      await createAccount({
        username: "new-person",
        password: RUNNER_PASSWORD,
        invite: INVITE,
      });
      await expect(dashboard.runs).toBeDisplayed({
        message: "the new person is signed in, on the Dashboard",
      });
    });
  });

  it("Update required: Check again asks the runner, and goes on when it serves the app", async () => {
    expected(
      "Check again asks once more; on a runner that serves this app it opens Sign in",
    );
    await openEmptyRunner(NEWER_ONLY);
    await isOpen("Update required", update);
    const runner = await changeRunner();
    await step("press Check again", async () => {
      await press(update.checkAgain);
      await isOpen("Sign in", signIn);
    });
    await step("the runner was asked", async () => {
      await driver.waitUntil(
        () => runner.relay.count("GET", "/api/session") >= 1,
        { timeoutMsg: "Check again did not ask the runner" },
      );
    });
  });
});
