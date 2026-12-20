// Signing in to the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md): a person signs in by typing, a wrong password
// shows the runner's own words, the eye shows what was typed, and signing out
// can't be undone with Back.

// The app on a runner of the test's own; scrolling; the result block; the
// screens.
import {
  openRunner,
  pressLine,
  signInToRunner,
  textOnScreen,
} from "../../framework/mobile/runnerApp";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../framework/mobile/runnerScreens/RunnerTabs";
import { SignInScreen } from "../../framework/mobile/runnerScreens/SignInScreen";

// The screens, found by their testIDs.
const signIn = new SignInScreen();
const tabs = new RunnerTabs();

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
      expect(tabs.dashboardRuns).toHaveText(String(stats.total), {
        message: "the Runs tile shows how many runs the runner has",
      }),
    );

    // Settings names them.
    await step("Settings shows the name and the role", async () => {
      await tabs.open("settings");
      await expect(textOnScreen(user.username)).toBeDisplayed({
        message: "Settings shows the name signed in with",
      });
      await expect(tabs.role).toHaveText("User", {
        message: "Settings shows the role the runner gave",
      });
    });
  });

  it("a wrong password shows the runner's own message and stays on Sign in", async () => {
    expected(
      "with a wrong password the app shows the same words the runner answers, and the Dashboard never opens",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    const wrong = `${user.password}-wrong`;
    const answer = await step("ask the runner what it says to that", () =>
      runner.api.answerTo("/api/login", {
        username: user.username,
        password: wrong,
      }),
    );
    fact("runner said", `${answer.status} ${answer.message}`);

    await step("type the wrong password", () =>
      signIn.signIn(user.username, wrong),
    );
    await step("Sign in shows the runner's message and stays", async () => {
      await expect(signIn.error).toHaveText(answer.message, {
        message: "the app shows the runner's own message",
      });
      await expect(signIn.page).toBeDisplayed({
        message: "the app stays on Sign in",
      });
      await expect(tabs.panel("dashboard")).not.toBeExisting({
        message: "the Dashboard never opens with a wrong password",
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
      await pressLine("signout-button");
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
