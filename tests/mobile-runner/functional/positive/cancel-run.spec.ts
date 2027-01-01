// Stopping a run from the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md): the screen and the runner must agree.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import {
  openRunner,
  signInToRunner,
} from "../../../../framework/mobile/runnerApp";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../../../framework/mobile/resultBlock";
import { startFromDashboard } from "../../../../framework/mobile/runner/steps";
import { RunViewPage } from "../../../../framework/mobile/runner/pom/RunViewPage";

// The screens, found by their testIDs.
const view = new RunViewPage();

describe("Cancelling a run in the Test Runner app", () => {
  it("Cancel run stops a running run, and the runner says the same", async () => {
    expected(
      "a run that is Running becomes Cancelled after Cancel run, offers Run again, and the runner's own answer is cancelled",
    );
    // Ten seconds a stage: the run is Running for 40 seconds, so it can't end
    // by itself before it is stopped.
    const runner = await openRunner({ TR_STUB_STEP_MS: "10000" });
    const user = await runner.api.signUp("phone-user");
    await signInToRunner(user);
    await startFromDashboard("group-sanity");
    await step("wait until it is Running", () => view.becomes("Running"));
    await step("press Cancel run; the screen says Cancelled", async () => {
      await view.cancel.click();
      await view.becomes("Cancelled");
      await expect(view.again).toBeDisplayed({
        message: "Run again takes the place of Cancel run",
      });
    });
    const [newest] = await runner.api.runs(user);
    fact("on the runner", `#${newest.runNumber}: ${newest.outcome}`);
    expectSame(
      newest.outcome,
      "cancelled",
      "the runner says the run was cancelled, like the app",
    );
    expectSame(
      runner.relay.count("POST", `/api/runs/${newest.id}/cancel`),
      1,
      "one press asks the runner to cancel once",
    );
  });
});
