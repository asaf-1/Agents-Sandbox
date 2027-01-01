// The keyboard never hides the form's button (Asaf, 2026-12-20, from the live
// app: "the kebord hide the buttons", "user need to see the button even if u as
// ai can press it urself think form user pooint"). On every screen of the Test
// Runner app with a text box, each box is tapped in turn the way a person moves
// down a form, and the box and the button that sends the form must both be in
// sight above the keyboard, with nothing scrolled by hand.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import {
  hideKeyboardIfShown,
  press,
  seenOverKeyboard,
  typeDownTheForm,
} from "../../../framework/mobile/android";
import {
  openRunner,
  signInToRunner,
} from "../../../framework/mobile/runnerApp";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { RunSheet } from "../../../framework/mobile/runner/pom/shell/RunSheet";
import { SignInPage } from "../../../framework/mobile/runner/pom/SignInPage";
import { RunPage } from "../../../framework/mobile/runner/pom/RunPage";
import { OptionsPage } from "../../../framework/mobile/runner/pom/OptionsPage";
import { HistoryPage } from "../../../framework/mobile/runner/pom/HistoryPage";
import { RunViewPage } from "../../../framework/mobile/runner/pom/RunViewPage";
import { LogPage } from "../../../framework/mobile/runner/pom/LogPage";
import { SettingsPage } from "../../../framework/mobile/runner/pom/SettingsPage";
import { UsersPage } from "../../../framework/mobile/runner/pom/UsersPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const sheet = new RunSheet();
const auth = new SignInPage();
const run = new RunPage();
const options = new OptionsPage();
const history = new HistoryPage();
const view = new RunViewPage();
const log = new LogPage();
const settings = new SettingsPage();
const users = new UsersPage();

// A word no suite and no run has.
const NOTHING = "zzz-nothing";

describe("The keyboard never hides the form's button in the Test Runner app", () => {
  it("on Sign in and on Create account with an invite code, every box and the button stay in sight", async () => {
    expected(
      "tapping Username, Password and Invite code in turn, each box and the form's button are whole above the keyboard",
    );
    await openRunner({
      TR_SIGNUP_MODE: "invite",
      TR_INVITE_CODE: "an-invite-code-for-the-keyboard-test",
    });
    await step("Sign in: Username, then Password", () =>
      typeDownTheForm([auth.username, auth.password], auth.submit),
    );
    await step(
      "Create account: Username, Password, then Invite code",
      async () => {
        await auth.createTab.click();
        await typeDownTheForm(
          [auth.newUsername, auth.newPassword, auth.invite],
          auth.create,
        );
      },
    );
  });

  it("on Users, a new password and Save password stay in sight; on Run, the reason and Start run", async () => {
    expected(
      "the Users sheet's New password box and Save password, and the run sheet's Reason box and Start run, are whole above the keyboard",
    );
    const runner = await openRunner();
    await runner.api.signUp("a-plain-user");
    await signInToRunner(runner.admin);
    await step("Users: a person's sheet, then Set a new password", async () => {
      await tabs.open("settings");
      await press(settings.users);
      await press(users.person("a-plain-user"));
      await users.resetPassword.click();
      await typeDownTheForm([users.newPassword], users.savePassword);
      await users.cancelPassword.click();
      await tabs.sheetClose.click();
      await tabs.back.click();
    });
    await step("Run: Sanity Test's sheet, then the reason", async () => {
      await tabs.open("run");
      await run.openFunctional();
      await press(run.flow("group-sanity"));
      await typeDownTheForm([sheet.reason], sheet.start);
    });
  });

  it("searching Run and History for nothing keeps the box and its Clear button in sight; so do Options and the console output's Find", async () => {
    expected(
      "a search that finds nothing on Run and on History leaves the box and the button that clears it whole above the keyboard; on Options the address box and the page's button are",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    await signInToRunner(user);
    await step("Run: search for something that is not there", async () => {
      await tabs.open("run");
      await run.search.click();
      await run.search.setValue(NOTHING);
      await seenOverKeyboard(
        [run.search, run.clearSearch],
        "searching Run for nothing, the box and Clear the search are both in sight",
      );
      await run.clearSearch.click();
      await hideKeyboardIfShown();
    });
    await step("Options: the address of the site to test", async () => {
      await run.options.click();
      await typeDownTheForm([options.targetUrl], options.reset);
      await tabs.back.click();
    });
    await step("History: search for something that is not there", async () => {
      await tabs.open("history");
      await history.search.click();
      await history.search.setValue(NOTHING);
      await seenOverKeyboard(
        [history.search, history.clear],
        "searching History for nothing, the box and Clear the filters are both in sight",
      );
      await history.clear.click();
      await hideKeyboardIfShown();
    });
    await step(
      "Console output: find a word in a past run's output",
      async () => {
        const past = await runner.api.pastRun(user, "group-sanity", "passed");
        await press(history.run(past.runNumber));
        await view.resultsDrawn();
        await press(view.output);
        await log.search.click();
        await log.search.setValue("test");
        await seenOverKeyboard(
          [log.search, log.next],
          "finding a word in the output, the box and Next match are both in sight",
        );
        await hideKeyboardIfShown();
      },
    );
  });
});
