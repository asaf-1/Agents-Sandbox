// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test as base,
} from "../../../framework/fixtures/resultBlock";
// One flow of the catalog, and a signed-out start.
import { SIGNED_OUT, flowById } from "../../../framework/helpers/runner";
// A runner of the test's own, and its owner.
import {
  ownRunner,
  signInOwner,
  type OwnRunner,
} from "../../../framework/runner/ownRunner";
// The steps these tests share with others.
import { pressRefresh, startRunByApi } from "../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunQuestion } from "../../../framework/runner/pom/shell/RunQuestion";
import { DashboardPage } from "../../../framework/runner/pom/DashboardPage";
import { RunViewPage } from "../../../framework/runner/pom/RunViewPage";

// The sanity test of the runner's Dashboard (#/dashboard): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is runner-dashboard-smoke.spec.ts.

// A runner of the test's own, so nothing pressed here is seen by another test,
// and a run that takes minutes, so it is still going when it is cancelled.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT, stepMs: "60000" });

test("the Dashboard's buttons work", async ({ page }) => {
  expected(
    "the owner: Cancel on a run that is going cancels it; Refresh asks the runner again; Run on a suite asks first, and Not now starts nothing; View opens that run",
  );
  const question = new RunQuestion(page);
  const dashboardPage = new DashboardPage(page);
  const runViewPage = new RunViewPage(page);

  await signInOwner(page.request);
  const id = await startRunByApi(
    page.request,
    "group-regression",
    "sanity: dashboard",
  );
  await dashboardPage.goto();

  await test.step("Cancel stops the run", async () => {
    await dashboardPage.cancelButton(id).click();
    await expect(dashboardPage.stateOf(id), "it is cancelled").toContainText(
      "cancelled",
      { timeout: 20_000 },
    );
    await expect(
      dashboardPage.cancelButton(id),
      "nothing left to cancel",
    ).toHaveCount(0);
  });

  await test.step("Refresh asks the runner again", async () => {
    await pressRefresh(page, dashboardPage.refreshButton, "/api/dashboard");
  });

  await test.step("Run on a suite asks first", async () => {
    await dashboardPage.runButton("group-smoke").click();
    await expect(question.title, "the question names the suite").toHaveText(
      `Run ${flowById("group-smoke").label}?`,
    );
    await question.notNowButton.click();
    await expect(question.root, "Not now closes it").toBeHidden();
    await expect(runViewPage.root, "and nothing started").toBeHidden();
  });

  await test.step("View opens the run", async () => {
    await dashboardPage.viewButton(id).click();
    await expect(runViewPage.title, "the run's page").toHaveText(
      flowById("group-regression").label as string,
    );
  });
});
