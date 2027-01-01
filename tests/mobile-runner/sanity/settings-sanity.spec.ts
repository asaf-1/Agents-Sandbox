// Sanity for Settings and Users in the Test Runner app, as an administrator.
//
// Every line, choice and button is pressed, and each does what it says.

// A press; the app on a runner of the test's own; the accounts' password; looking
// at a screen; the result block; the steps to Users; the screens.
import { press } from "../../../framework/mobile/android";
import { choose, isOpen } from "../../../framework/mobile/look";
import {
  expected,
  expectSame,
  step,
} from "../../../framework/mobile/resultBlock";
import {
  openRunner,
  signInToRunner,
} from "../../../framework/mobile/runnerApp";
import { RUNNER_PASSWORD } from "../../../framework/mobile/runnerApi";
import { openUsers } from "../../../framework/mobile/runner/steps";
import { SettingsPage } from "../../../framework/mobile/runner/pom/SettingsPage";
import { SignInPage } from "../../../framework/mobile/runner/pom/SignInPage";
import { UsersPage } from "../../../framework/mobile/runner/pom/UsersPage";
import { RunnerTabs } from "../../../framework/mobile/runner/pom/shell/RunnerTabs";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const settings = new SettingsPage();
const users = new UsersPage();
const signIn = new SignInPage();

// Where this test's runner says its runs go.
const REPOSITORY = "asaf-1/Agents-Sandbox";

describe("Sanity: Settings and Users in the Test Runner app", () => {
  it("Settings: the themes, Runs go to, Users and Sign out work", async () => {
    expected(
      "Light, Dark and System are each marked when pressed; Runs go to opens a sheet with the repository, and its X closes it; Users opens and Back returns; Sign out opens Sign in",
    );
    const runner = await openRunner({ TR_REPO: REPOSITORY });
    await signInToRunner(runner.admin);
    await tabs.open("settings");
    await step("each theme is marked when it is pressed", async () => {
      for (const theme of ["light", "dark", "system"] as const) {
        await choose(`the ${theme} theme`, settings.theme(theme));
      }
    });
    await step("Runs go to opens its sheet, and X closes it", async () => {
      await press(settings.runsGoTo);
      await expect(settings.repository).toHaveText(REPOSITORY, {
        message: "the sheet names the repository",
      });
      await tabs.sheetClose.click();
      await expect(settings.runsGoToSheet).not.toBeExisting({
        message: "the X closes the sheet",
      });
    });
    await step("Users opens, and Back returns", async () => {
      await press(settings.users);
      await isOpen("Users", users);
      await tabs.back.click();
      await isOpen("Settings", settings);
    });
    await step("Sign out opens Sign in", async () => {
      await press(settings.signOut);
      await isOpen("Sign in", signIn);
    });
  });

  it("Users: the role, a new password, Keep, Delete and the X work", async () => {
    expected(
      "a person's sheet opens and its X closes it; she becomes an administrator and a plain user again; the new password signs her in on the runner; Delete asks again, Keep goes back, and the second Delete removes her",
    );
    const runner = await openRunner();
    await runner.api.signUp("a-plain-user");
    await signInToRunner(runner.admin);
    await openUsers(runner.admin.username);
    const person = () => users.person("a-plain-user");

    await step("her sheet opens, and X closes it", async () => {
      await press(person());
      await expect(tabs.sheetTitle).toHaveText("a-plain-user", {
        message: "the sheet is hers",
      });
      await tabs.sheetClose.click();
      await expect(users.sheet).not.toBeExisting({
        message: "the X closes the sheet",
      });
    });
    for (const [button, role] of [
      ["Make administrator", "Administrator"],
      ["Make a plain user", "User"],
    ]) {
      await step(`${button}: the list says ${role}`, async () => {
        await press(person());
        await users.changeRole.click();
        await expect(users.roleOf("a-plain-user")).toHaveText(role, {
          message: `after ${button} the list says ${role}`,
        });
      });
    }
    await step("Reset password gives her one that works", async () => {
      const password = `${RUNNER_PASSWORD}-new`;
      await press(person());
      await users.resetPassword.click();
      await users.newPassword.setValue(password);
      await users.savePassword.click();
      await expect(users.sheet).not.toBeExisting({
        message: "the sheet closes when the password is saved",
      });
      const answer = await runner.api.answerTo("/api/login", {
        username: "a-plain-user",
        password,
      });
      expectSame(answer.status, 200, "the runner takes the new password");
    });
    await step("Delete asks again, and Keep goes back", async () => {
      await press(person());
      await users.delete.click();
      await users.keep.click();
      await expect(users.changeRole).toBeDisplayed({
        message: "Keep goes back to her sheet",
      });
    });
    await step("the second Delete removes her", async () => {
      await users.delete.click();
      await users.confirmDelete.click();
      await expect(person()).not.toBeExisting({
        message: "she is gone from the list",
      });
    });
  });
});
