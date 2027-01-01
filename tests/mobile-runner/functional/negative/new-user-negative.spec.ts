// A new person in the Test Runner app who gets Create account wrong, in every way
// there is. The whole way, done right: new-user.spec.ts.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import { openRunner } from "../../../../framework/mobile/runnerApp";
import { RUNNER_PASSWORD } from "../../../../framework/mobile/runnerApi";
import {
  expected,
  expectSame,
  step,
} from "../../../../framework/mobile/resultBlock";
import { createAccount } from "../../../../framework/mobile/runner/steps";
import { RunnerTabs } from "../../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { SignInPage } from "../../../../framework/mobile/runner/pom/SignInPage";
import { DashboardPage } from "../../../../framework/mobile/runner/pom/DashboardPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const auth = new SignInPage();
const dashboard = new DashboardPage();

// The invite code, and a runner for invited people only.
const INVITE = "an-invite-code-for-one-phone-test";
const INVITED_ONLY = {
  TR_SIGNUP_MODE: "invite",
  TR_INVITE_CODE: INVITE,
  TR_STUB_STEP_MS: "400",
};

describe("A new person who gets the form wrong in the Test Runner app", () => {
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
      await expect(dashboard.runs).toBeDisplayed({
        message: "the same form lets her in",
      });
    });
  });
});
