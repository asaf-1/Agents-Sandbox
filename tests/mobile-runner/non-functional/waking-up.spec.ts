// The Test Runner app while a runner that was asleep wakes up (Part 7 of
// md/plans/runner-app-plan.md). The live runner is on a free server that sleeps
// when nobody uses it, and its first answer can take up to a minute; a spinner
// alone looked broken. Here the relay between the phone and the test's own
// runner holds every call, the way a sleeping server does, and lets them go.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import {
  closeRunnerApp,
  openApp,
  openRunner,
  textOnScreen,
} from "../../../framework/mobile/runnerApp";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { SignInPage } from "../../../framework/mobile/runner/pom/SignInPage";
import { BootPage } from "../../../framework/mobile/runner/pom/BootPage";

// The screens, found by their testIDs.
const auth = new SignInPage();
const boot = new BootPage();

describe("The Test Runner app while the runner wakes up", () => {
  it("says the runner is waking up while its first answer is slow, then opens as usual", async () => {
    expected(
      "with the runner's answers held, the first screen says 'Waking up the test runner'; once they come, Sign in shows and the message is gone",
    );
    const runner = await openRunner();
    await step("close the app, and hold every call to the runner", async () => {
      await closeRunnerApp();
      runner.relay.hold();
    });
    await step("open the app: it says the runner is waking up", async () => {
      await openApp();
      await expect(boot.wakingUp).toBeDisplayed({
        message: "a slow first answer gets words, not a spinner alone",
      });
      await expect(textOnScreen("Waking up the test runner")).toBeDisplayed({
        message: "it says what is going on",
      });
    });
    await step("the runner answers: Sign in shows", async () => {
      runner.relay.release();
      await expect(auth.page).toBeDisplayed({
        message: "the app goes on by itself once the runner answers",
      });
      await expect(boot.wakingUp).not.toBeExisting({
        message: "and the waking message is gone",
      });
    });
  });
});
