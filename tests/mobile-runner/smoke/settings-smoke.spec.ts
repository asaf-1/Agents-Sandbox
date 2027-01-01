// Smoke for Settings and Users in the Test Runner app, as an administrator: each
// opens with every part in its place.
//
// Nothing is pressed but what opens the next screen: what the buttons do is in
// tests/mobile-runner/sanity/settings-sanity.spec.ts.

// The app on a runner of the test's own; looking at a whole screen; the result
// block; the steps to Users; the screens.
import { seeWhole } from "../../../framework/mobile/look";
import { expected } from "../../../framework/mobile/resultBlock";
import {
  openRunner,
  signInToRunner,
} from "../../../framework/mobile/runnerApp";
import { openUsers } from "../../../framework/mobile/runner/steps";
import { SettingsPage } from "../../../framework/mobile/runner/pom/SettingsPage";
import { UsersPage } from "../../../framework/mobile/runner/pom/UsersPage";
import { RunnerTabs } from "../../../framework/mobile/runner/pom/shell/RunnerTabs";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const settings = new SettingsPage();
const users = new UsersPage();

describe("Smoke: Settings and Users in the Test Runner app", () => {
  it("Settings and Users show every part", async () => {
    expected(
      "Settings: who is signed in and their role, Users, the three themes, Runs go to, Sign out; Users: both accounts with their roles, and how accounts are made",
    );
    const runner = await openRunner();
    await runner.api.signUp("a-plain-user");
    await signInToRunner(runner.admin);

    await tabs.open("settings");
    await seeWhole("Settings", settings, tabs.toast, [
      ["who is signed in", settings.username],
      ["their role", settings.role],
      ["Users", settings.users],
      ["the System theme", settings.theme("system")],
      ["the Light theme", settings.theme("light")],
      ["the Dark theme", settings.theme("dark")],
      ["Runs go to", settings.runsGoTo],
      ["Sign out", settings.signOut],
    ]);

    await openUsers(runner.admin.username);
    await seeWhole("Users", users, tabs.toast, [
      ["the administrator", users.person(runner.admin.username)],
      ["their role", users.roleOf(runner.admin.username)],
      ["the plain user", users.person("a-plain-user")],
      ["their role", users.roleOf("a-plain-user")],
      ["how accounts are made", users.signUpMode],
      ["whether a code is set", users.inviteCode],
    ]);
  });
});
