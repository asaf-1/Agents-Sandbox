// The Users screen of the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md), for an administrator. A plain user has none:
// users-negative.spec.ts.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import { press, scrollTo } from "../../../../framework/mobile/android";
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
import { SettingsPage } from "../../../../framework/mobile/runner/pom/SettingsPage";
import { UsersPage } from "../../../../framework/mobile/runner/pom/UsersPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const settings = new SettingsPage();
const users = new UsersPage();

describe("Users in the Test Runner app", () => {
  it("an administrator opens Users from Settings and sees every account with its role", async () => {
    expected(
      "Settings says Administrator and has a Users line; Users lists each account the runner has, with the same role",
    );
    const runner = await openRunner();
    await runner.api.signUp("a-plain-user");
    const { users: accounts } = await runner.api.read<{
      users: { username: string; role: string }[];
    }>(runner.admin, "/api/users");
    await signInToRunner(runner.admin);
    await step("open Settings, then Users", async () => {
      await tabs.open("settings");
      await expect(settings.role).toHaveText("Administrator", {
        message: "Settings says the account is an administrator",
      });
      await expect(textOnScreen("Administration")).toBeDisplayed({
        message: "an administrator has the Administration part",
      });
      await press(settings.users);
      await expect(users.page).toBeDisplayed({
        message: "the Users line opens Users",
      });
      await users.person("the-admin").waitForDisplayed();
    });
    await step("every account is there with its role", async () => {
      for (const { username, role } of accounts) {
        await expect(await scrollTo(users.roleOf(username))).toHaveText(
          role === "admin" ? "Administrator" : "User",
          { message: `${username} is listed with the runner's role` },
        );
      }
    });
    fact("accounts", accounts.length);
    expectSame(accounts.length, 2, "the runner has the two accounts made here");
  });
});
