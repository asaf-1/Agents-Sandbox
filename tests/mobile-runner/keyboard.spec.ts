// The keyboard never hides the form's button (Asaf, 2026-12-20, from the live
// app: "the kebord hide the buttons", "user need to see the button even if u as
// ai can press it urself think form user pooint"). On every screen of the Test
// Runner app with a text box, each box is tapped in turn the way a person moves
// down a form, and the box and the button that sends the form must both be in
// sight above the keyboard, with nothing scrolled by hand.

// The keyboard checks; the app on a runner of the test's own; the result block;
// the screens.
import {
  hideKeyboardIfShown,
  seenOverKeyboard,
  typeDownTheForm,
} from "../../framework/mobile/android";
import {
  openRunner,
  pressLine,
  signInToRunner,
} from "../../framework/mobile/runnerApp";
import { expected, step } from "../../framework/mobile/resultBlock";
import {
  RunScreen,
  RunViewScreen,
} from "../../framework/mobile/runnerScreens/RunScreens";
import { RunnerTabs } from "../../framework/mobile/runnerScreens/RunnerTabs";
import { SignInScreen } from "../../framework/mobile/runnerScreens/SignInScreen";

// A word no suite and no run has.
const NOTHING = "zzz-nothing";

// The screens, found by their testIDs.
const auth = new SignInScreen();
const tabs = new RunnerTabs();
const run = new RunScreen();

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
      typeDownTheForm(["signin-username", "signin-password"], "signin-submit"),
    );
    await step(
      "Create account: Username, Password, then Invite code",
      async () => {
        await auth.createTab.click();
        await typeDownTheForm(
          ["signup-username", "signup-password", "signup-invite"],
          "signup-submit",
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
      await pressLine("settings-users");
      await pressLine("user-a-plain-user");
      await $("id=user-password").click();
      await typeDownTheForm(["user-new-password"], "user-password-save");
      await $("id=user-password-cancel").click();
      await $("id=sheet-close").click();
      await tabs.back.click();
    });
    await step("Run: Sanity Test's sheet, then the reason", async () => {
      await tabs.open("run");
      await run.openFunctional();
      await pressLine("flow-group-sanity");
      await typeDownTheForm(["run-confirm-reason"], "run-confirm-start");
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
      await $("id=flow-filter").click();
      await $("id=flow-filter").setValue(NOTHING);
      await seenOverKeyboard(
        ["flow-filter", "flow-filters-reset"],
        "searching Run for nothing, the box and Clear the search are both in sight",
      );
      await $("id=flow-filters-reset").click();
      await hideKeyboardIfShown();
    });
    await step("Options: the address of the site to test", async () => {
      await $("id=options-open").click();
      await typeDownTheForm(["option-target-url"], "options-reset");
      await tabs.back.click();
    });
    await step("History: search for something that is not there", async () => {
      await tabs.open("history");
      await $("id=history-search").click();
      await $("id=history-search").setValue(NOTHING);
      await seenOverKeyboard(
        ["history-search", "history-clear"],
        "searching History for nothing, the box and Clear the filters are both in sight",
      );
      await $("id=history-clear").click();
      await hideKeyboardIfShown();
    });
    await step(
      "Console output: find a word in a past run's output",
      async () => {
        const past = await runner.api.pastRun(user, "group-sanity", "passed");
        await pressLine(`run-${past.runNumber}`);
        await new RunViewScreen().resultsDrawn();
        await pressLine("log-open");
        await $("id=log-find").click();
        await $("id=log-find").setValue("test");
        await seenOverKeyboard(
          ["log-find", "log-next"],
          "finding a word in the output, the box and Next match are both in sight",
        );
        await hideKeyboardIfShown();
      },
    );
  });
});
