// Signing in to the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md): a person signs in by typing, a wrong password
// shows the runner's own words, the eye shows what was typed, and signing out
// can't be undone with Back. A wrong
// password: sign-in-negative.spec.ts.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import { press } from "../../../../framework/mobile/android";
import {
  openRunner,
  signInToRunner,
  textOnScreen,
} from "../../../../framework/mobile/runnerApp";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { SignInPage } from "../../../../framework/mobile/runner/pom/SignInPage";
import { DashboardPage } from "../../../../framework/mobile/runner/pom/DashboardPage";
import { SettingsPage } from "../../../../framework/mobile/runner/pom/SettingsPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const signIn = new SignInPage();
const dashboard = new DashboardPage();
const settings = new SettingsPage();

describe("Signing in to the Test Runner app", () => {
  it("a user signs in by typing; the Dashboard shows the runner's numbers and Settings says who they are", async () => {
    expected(
      "after typing the name and the password the Dashboard shows as many runs as the runner has, and Settings shows the same name with the role User",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    await signInToRunner(user);

    // The Dashboard's number is the runner's own.
    const { stats } = await runner.api.read<{ stats: { total: number } }>(
      user,
      "/api/dashboard",
    );
    fact("runs", stats.total);
    await step("the Dashboard counts the runner's runs", () =>
      expect(dashboard.runs).toHaveText(String(stats.total), {
        message: "the Runs tile shows how many runs the runner has",
      }),
    );

    // Settings names them.
    await step("Settings shows the name and the role", async () => {
      await tabs.open("settings");
      await expect(textOnScreen(user.username)).toBeDisplayed({
        message: "Settings shows the name signed in with",
      });
      await expect(settings.role).toHaveText("User", {
        message: "Settings shows the role the runner gave",
      });
    });
  });

  it("the eye shows the password that was typed, and hides it again, on Sign in and on Create account", async () => {
    expected(
      "in both password boxes the password is dots, the eye shows exactly what was typed, and a second press makes it dots again",
    );
    await openRunner();
    const typed = "a password with spaces ";
    const eyeWorks = async (
      where: string,
      box: typeof signIn.password,
      eye: typeof signIn.eye,
    ) => {
      await step(`${where}: type a password; it shows as dots`, async () => {
        await box.setValue(typed);
        await expect(box).not.toHaveText(typed, {
          trim: false,
          message: `${where}: the password is hidden while it is typed`,
        });
      });
      await step(`${where}: press the eye; the password shows`, async () => {
        await eye.click();
        await expect(box).toHaveText(typed, {
          trim: false,
          message: `${where}: the eye shows the password, the space at its end too`,
        });
      });
      await step(`${where}: press it again; it is dots again`, async () => {
        await eye.click();
        await expect(box).not.toHaveText(typed, {
          trim: false,
          message: `${where}: a second press hides the password again`,
        });
      });
    };
    await eyeWorks("Sign in", signIn.password, signIn.eye);
    await signIn.createTab.click();
    await eyeWorks("Create account", signIn.newPassword, signIn.newEye);
  });

  it("signing out from Settings goes back to Sign in, and Back does not return", async () => {
    expected(
      "Sign out shows Sign in, the runner's session is over, and Android's Back does not bring the Dashboard back",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    await runner.api.signOut(user);
    await signInToRunner(user);
    expectSame(
      await runner.api.isSignedIn(runner.admin, user.username),
      true,
      "the runner has the phone's session before signing out",
    );
    await step("open Settings and press Sign out", async () => {
      await tabs.open("settings");
      await press(settings.signOut);
      await expect(signIn.page).toBeDisplayed({
        message: "signing out shows Sign in",
      });
    });
    expectSame(
      await runner.api.isSignedIn(runner.admin, user.username),
      false,
      "signing out ends the session on the runner too",
    );
    await step("Android's Back does not reopen the Dashboard", async () => {
      await driver.back();
      await expect(tabs.panel("dashboard")).not.toBeExisting({
        message: "Back after signing out never shows the Dashboard",
      });
    });
  });
});
