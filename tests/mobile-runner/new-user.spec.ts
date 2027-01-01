// A new person in the Test Runner app, from the invite code to coming back
// another day (Asaf, 2026-12-20: "the create new user e2e workflow and other
// scenarios"). The runner is set up like the live one: only invited people. The
// same on the website: tests/runner/functional/positive/runner-new-user.spec.ts. Accounts that last
// through a restart: kept-accounts.spec.ts.

// Scrolling; the app on a runner of the test's own; the result block; the screens.
import { scrollTo } from "../../framework/mobile/android";
import {
  closeRunnerApp,
  openApp,
  openRunner,
  pressLine,
  signInToRunner,
  textOnScreen,
} from "../../framework/mobile/runnerApp";
import { RUNNER_PASSWORD } from "../../framework/mobile/runnerApi";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../framework/mobile/runnerScreens/RunnerTabs";
import {
  RunViewScreen,
  startFromDashboard,
} from "../../framework/mobile/runnerScreens/RunScreens";
import { SignInScreen } from "../../framework/mobile/runnerScreens/SignInScreen";

// The screens, found by their testIDs, and a runner for invited people only.
const auth = new SignInScreen();
const tabs = new RunnerTabs();
const view = new RunViewScreen();
const INVITE = "an-invite-code-for-one-phone-test";
const INVITED_ONLY = {
  TR_SIGNUP_MODE: "invite",
  TR_INVITE_CODE: INVITE,
  TR_STUB_STEP_MS: "400",
};

// Fills Create account, as a person does, and sends it.
async function createAccount(form: {
  username: string;
  password?: string;
  invite?: string;
}): Promise<void> {
  await auth.newUsername.setValue(form.username);
  await auth.newPassword.setValue(form.password ?? RUNNER_PASSWORD);
  await auth.invite.setValue(form.invite ?? INVITE);
  await auth.create.click();
}

describe("A new person in the Test Runner app", () => {
  it("creates an account with the invite code, runs a suite, signs out, and finds the run again", async () => {
    expected(
      "signed in at once, a plain user; Smoke Test runs to Passed; the app closed and opened again is still signed in; after signing out a wrong password is refused, and the right one shows the same run in History, started in their name",
    );
    const runner = await openRunner(INVITED_ONLY);
    await step("create the account", async () => {
      await auth.createTab.click();
      await createAccount({ username: "dana" });
      await expect(tabs.dashboardRuns).toBeDisplayed({
        message: "signed in at once, on the Dashboard",
      });
      await $("id=flow-group-smoke").waitForDisplayed();
    });
    await startFromDashboard("group-smoke");
    await view.becomes("Passed");
    const [run] = await runner.api.runs(runner.admin);
    fact("her run", run.displayTitle);
    expectSame(
      run.displayTitle.includes("dana"),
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
      await expect(tabs.role).toHaveText("User", { message: "a plain user" });
    });
    await step("sign out; a wrong password is refused", async () => {
      await pressLine("signout-button");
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
      await expect(await scrollTo(`run-${run.runNumber}`)).toBeDisplayed({
        message: "the run she started is listed",
      });
    });
  });

  it("gets the form wrong in every way, is told why each time, and then gets in", async () => {
    expected(
      "a short name, a name with a space, a short password, a wrong code and a name somebody has: the runner's own message each time, and nobody is let in; then the same form with everything right opens the Dashboard",
    );
    // The same questions come from the computer too, at an address of its own: a
    // runner takes 8 sign-ups from one address before it says wait.
    const runner = await openRunner({
      ...INVITED_ONLY,
      TR_TRUST_PROXY: "true",
    });
    await auth.createTab.click();
    const good = {
      username: "dana",
      password: RUNNER_PASSWORD,
      invite: INVITE,
    };
    const tries = [
      { what: "a short name", form: { ...good, username: "da" } },
      {
        what: "a name with a space",
        form: { ...good, username: "dana smith" },
      },
      { what: "a short password", form: { ...good, password: "too-short" } },
      { what: "a wrong code", form: { ...good, invite: "not-the-code" } },
      { what: "a name somebody has", form: { ...good, username: "The-Admin" } },
    ];
    for (const { what, form } of tries) {
      await step(`${what}: the runner's reason shows`, async () => {
        // What the runner says to the same from the computer.
        const { status, message } = await runner.api.answerTo(
          "/api/signup",
          {
            username: form.username,
            password: form.password,
            inviteCode: form.invite,
          },
          "203.0.113.7",
        );
        expectSame(status >= 400, true, `the runner refuses ${what}`);
        await createAccount(form);
        await expect(auth.createError).toHaveText(message, {
          message: `the form says why: ${what}`,
        });
        await expect(tabs.panel("dashboard")).not.toBeExisting({
          message: "nobody is let in",
        });
      });
    }
    await step("everything right: the Dashboard opens", async () => {
      await createAccount(good);
      await expect(tabs.dashboardRuns).toBeDisplayed({
        message: "the same form lets her in",
      });
    });
  });
});
