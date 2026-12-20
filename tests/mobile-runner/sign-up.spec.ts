// Making an account in the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md), on the three kinds of runner: one open to
// anyone, one that asks for an invite code, and one that takes nobody.

// The app on a runner of the test's own; the calls from the computer; the
// result block; the screens.
import {
  openEmptyRunner,
  openRunner,
  textOnScreen,
  type TestRunner,
} from "../../framework/mobile/runnerApp";
import { RUNNER_PASSWORD } from "../../framework/mobile/runnerApi";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../framework/mobile/runnerScreens/RunnerTabs";
import { SignInScreen } from "../../framework/mobile/runnerScreens/SignInScreen";

// The screens, found by their testIDs.
const auth = new SignInScreen();
const tabs = new RunnerTabs();

// Opens Create account and types a name and a password.
async function fillCreateAccount(username: string): Promise<void> {
  await auth.createTab.click();
  await auth.newUsername.setValue(username);
  await auth.newPassword.setValue(RUNNER_PASSWORD);
}

// The role the runner has for this name; nothing when there is no such account.
async function roleOnRunner(
  runner: TestRunner,
  username: string,
): Promise<string | undefined> {
  const { users } = await runner.api.read<{
    users: { username: string; role: string }[];
  }>(runner.admin, "/api/users");
  const role = users.find((one) => one.username === username)?.role;
  fact("on the runner", `${username}: ${role ?? "no account"}`);
  return role;
}

// The new person is signed in on the phone, and the runner has the account.
async function isIn(runner: TestRunner, username: string): Promise<void> {
  await expect(tabs.dashboardRuns).toBeDisplayed({
    message: "the new account is signed in at once, on the Dashboard",
  });
  await tabs.open("settings");
  await expect(textOnScreen(username)).toBeDisplayed({
    message: "Settings shows the new name",
  });
  await expect(tabs.role).toHaveText("User", {
    message: "a new account is a plain user",
  });
  expectSame(
    await roleOnRunner(runner, username),
    "user",
    `the runner has the account ${username} as a plain user`,
  );
}

describe("Making an account in the Test Runner app", () => {
  it("on an open runner a new account is made by typing a name and a password, and is signed in at once", async () => {
    expected(
      "no invite code is asked for; Create account opens the Dashboard, Settings shows the new name as a User, and the runner lists the account",
    );
    const runner = await openRunner();
    await step("type a name and a password, then Create account", async () => {
      await fillCreateAccount("new-person");
      await expect(auth.invite).not.toBeExisting({
        message: "an open runner asks for no invite code",
      });
      await auth.create.click();
    });
    await step("the new account is signed in", () =>
      isIn(runner, "new-person"),
    );
  });

  it("with an invite code asked for, no code shows the runner's message and the right one lets them in", async () => {
    expected(
      "with the code left empty the app shows the runner's own words and makes no account; with the right code the account is made and signed in",
    );
    const code = "an-invite-code-for-one-phone-test";
    const runner = await openRunner({
      TR_SIGNUP_MODE: "invite",
      TR_INVITE_CODE: code,
    });
    const answer = await step("ask the runner what it says to no code", () =>
      runner.api.answerTo("/api/signup", {
        username: "new-person",
        password: RUNNER_PASSWORD,
        inviteCode: "",
      }),
    );
    fact("runner said", `${answer.status} ${answer.message}`);

    await step("leave the code empty; the runner's words show", async () => {
      await fillCreateAccount("new-person");
      await auth.create.click();
      await expect(auth.createError).toHaveText(answer.message, {
        message: "the app shows the runner's own message about the code",
      });
      await expect(tabs.panel("dashboard")).not.toBeExisting({
        message: "nobody gets in without the code",
      });
      expectSame(
        await roleOnRunner(runner, "new-person"),
        undefined,
        "the runner made no account without the code",
      );
    });
    await step("type the right code; the account is made", async () => {
      await auth.invite.setValue(code);
      await auth.create.click();
      await isIn(runner, "new-person");
    });
  });

  it("a runner that takes no new accounts says so instead of showing a form", async () => {
    expected(
      "Create account shows 'New accounts are off on this runner…' and no boxes to type in, and no button",
    );
    await openEmptyRunner({ TR_SIGNUP_MODE: "off" });
    await step("open Create account; it says accounts are off", async () => {
      await auth.createTab.click();
      await expect(auth.closed).toHaveText(
        "New accounts are off on this runner. Ask an administrator for one.",
        { message: "the app says why there is no form" },
      );
      for (const part of [auth.newUsername, auth.newPassword, auth.create]) {
        await expect(part).not.toBeExisting({
          message: "there is no form that could only fail",
        });
      }
    });
  });
});
