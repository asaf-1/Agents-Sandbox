// Making an account in the test runner's phone app on a runner open to anyone
// (Part 3 of md/plans/runner-app-plan.md). A runner that asks for an invite code,
// and one that takes nobody: sign-up-negative.spec.ts.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import {
  openRunner,
  textOnScreen,
  type TestRunner,
} from "../../../../framework/mobile/runnerApp";
import { RUNNER_PASSWORD } from "../../../../framework/mobile/runnerApi";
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
const auth = new SignInPage();
const dashboard = new DashboardPage();
const settings = new SettingsPage();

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
  await expect(dashboard.runs).toBeDisplayed({
    message: "the new account is signed in at once, on the Dashboard",
  });
  await tabs.open("settings");
  await expect(textOnScreen(username)).toBeDisplayed({
    message: "Settings shows the new name",
  });
  await expect(settings.role).toHaveText("User", {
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
});
