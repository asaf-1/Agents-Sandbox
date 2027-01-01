// Signing in to the test runner's phone app with a wrong password: the runner's own
// words show. Signing in: sign-in.spec.ts.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import { openRunner } from "../../../../framework/mobile/runnerApp";
import { expected, fact, step } from "../../../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { SignInPage } from "../../../../framework/mobile/runner/pom/SignInPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const signIn = new SignInPage();

describe("Signing in to the Test Runner app with a wrong password", () => {
  it("a wrong password shows the runner's own message and stays on Sign in", async () => {
    expected(
      "with a wrong password the app shows the same words the runner answers, and the Dashboard never opens",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    const wrong = `${user.password}-wrong`;
    const answer = await step("ask the runner what it says to that", () =>
      runner.api.answerTo("/api/login", {
        username: user.username,
        password: wrong,
      }),
    );
    fact("runner said", `${answer.status} ${answer.message}`);

    await step("type the wrong password", () =>
      signIn.signIn(user.username, wrong),
    );
    await step("Sign in shows the runner's message and stays", async () => {
      await expect(signIn.error).toHaveText(answer.message, {
        message: "the app shows the runner's own message",
      });
      await expect(signIn.page).toBeDisplayed({
        message: "the app stays on Sign in",
      });
      await expect(tabs.panel("dashboard")).not.toBeExisting({
        message: "the Dashboard never opens with a wrong password",
      });
    });
  });
});
