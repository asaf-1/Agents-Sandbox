// The Users screen of the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md): an administrator has it, a plain user does not,
// in the app and on the runner.

// Scrolling; the app on a runner of the test's own; the result block; the
// screens.
import { scrollTo } from "../../framework/mobile/android";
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

// The tabs, found by their testIDs.
const tabs = new RunnerTabs();

describe("Users in the Test Runner app", () => {
  it("an administrator opens Users from Settings and sees every account with its role", async () => {
    expected(
      "Settings says Administrator and has a Users line; Users lists each account the runner has, with the same role",
    );
    const runner = await openRunner();
    await runner.api.signUp("a-plain-user");
    const { users } = await runner.api.read<{
      users: { username: string; role: string }[];
    }>(runner.admin, "/api/users");
    await signInToRunner(runner.admin);
    await step("open Settings, then Users", async () => {
      await tabs.open("settings");
      await expect(tabs.role).toHaveText("Administrator", {
        message: "Settings says the account is an administrator",
      });
      await expect(textOnScreen("Administration")).toBeDisplayed({
        message: "an administrator has the Administration part",
      });
      await pressLine("settings-users");
      await expect($("id=panel-users")).toBeDisplayed({
        message: "the Users line opens Users",
      });
      await $("id=user-the-admin").waitForDisplayed();
    });
    await step("every account is there with its role", async () => {
      for (const { username, role } of users) {
        await expect(await scrollTo(`user-${username}-role`)).toHaveText(
          role === "admin" ? "Administrator" : "User",
          { message: `${username} is listed with the runner's role` },
        );
      }
    });
    fact("accounts", users.length);
    expectSame(users.length, 2, "the runner has the two accounts made here");
  });

  it("a plain user has no Users line, and the runner refuses them too", async () => {
    expected(
      "Settings says User and has no Administration part down to its last button; the runner answers 403 to the same person",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    await signInToRunner(user);
    await step(
      "look through all of Settings; nothing about users",
      async () => {
        await tabs.open("settings");
        await expect(tabs.role).toHaveText("User", {
          message: "Settings says the account is a plain user",
        });
        // At the top of Settings, then down to its last button.
        for (const where of ["at the top", "further down"]) {
          await expect(tabs.users).not.toBeExisting({
            message: `a plain user sees no Users line ${where}`,
          });
          await expect(textOnScreen("Administration")).not.toBeExisting({
            message: `nor the Administration part ${where}`,
          });
          await scrollTo("signout-button");
        }
      },
    );
    const status = await runner.api.statusOf(user, "/api/users");
    fact("runner said", status);
    expectSame(status, 403, "the runner refuses a plain user the accounts");
  });
});
