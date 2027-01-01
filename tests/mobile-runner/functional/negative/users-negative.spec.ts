// The Users screen of the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md) is an administrator's: a plain user has no way to it,
// in the app or on the runner. An administrator's: users.spec.ts.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import { scrollTo } from "../../../../framework/mobile/android";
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

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const settings = new SettingsPage();

describe("Users, for a plain user of the Test Runner app", () => {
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
        await expect(settings.role).toHaveText("User", {
          message: "Settings says the account is a plain user",
        });
        // At the top of Settings, then down to its last button.
        for (const where of ["at the top", "further down"]) {
          await expect(settings.users).not.toBeExisting({
            message: `a plain user sees no Users line ${where}`,
          });
          await expect(textOnScreen("Administration")).not.toBeExisting({
            message: `nor the Administration part ${where}`,
          });
          await scrollTo(settings.signOut);
        }
      },
    );
    const status = await runner.api.statusOf(user, "/api/users");
    fact("runner said", status);
    expectSame(status, 403, "the runner refuses a plain user the accounts");
  });
});
