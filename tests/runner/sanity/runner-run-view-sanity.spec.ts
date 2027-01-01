// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test as base,
} from "../../../framework/fixtures/resultBlock";
// A signed-out start.
import { SIGNED_OUT } from "../../../framework/helpers/runner";
// A runner of the test's own, and its owner.
import {
  ownRunner,
  signInOwner,
  type OwnRunner,
} from "../../../framework/runner/ownRunner";
// The steps these tests share with others.
import {
  expectOutcome,
  findRun,
  startRunByApi,
} from "../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunQuestion } from "../../../framework/runner/pom/shell/RunQuestion";
import { RunViewPage } from "../../../framework/runner/pom/RunViewPage";
import { HistoryPage } from "../../../framework/runner/pom/HistoryPage";

// The sanity test of the runner's run page (#/runs/<id>): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is runner-run-view-smoke.spec.ts.

// A runner of the test's own, so nothing pressed here is seen by another test,
// and a run that takes minutes, so it is still going when it is cancelled.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT, stepMs: "60000" });

test("the run page's buttons, console tabs and link work", async ({ page }) => {
  expected(
    "the owner: on a run that is going, Refresh logs asks again and Cancel run cancels it; on one that passed, each job's tab shows its output, Run again asks first, the link leads to GitHub, and History goes back to the list",
  );
  const question = new RunQuestion(page);
  const runViewPage = new RunViewPage(page);
  const historyPage = new HistoryPage(page);

  await signInOwner(page.request);

  await test.step("a run that is going: Refresh logs, then Cancel run", async () => {
    const id = await startRunByApi(
      page.request,
      "group-regression",
      "sanity: run page",
    );
    await runViewPage.goto(id);
    await expect(runViewPage.cancelButton, "it can be cancelled").toBeVisible();
    await Promise.all([
      page.waitForResponse((answer) =>
        answer.url().endsWith(`/api/runs/${id}/logs`),
      ),
      runViewPage.refreshLogsButton.click(),
    ]);
    await runViewPage.cancelButton.click();
    await expectOutcome(page, "Cancelled");
    await expect(runViewPage.cancelButton, "nothing to cancel").toBeHidden();
  });

  // A run of the starter history that passed.
  const passed = await findRun(
    page.request,
    "spec-app-react-bank-cards",
    "passed",
  );
  await runViewPage.goto(passed);
  await expectOutcome(page, "Passed");

  await test.step("each job's tab shows its output", async () => {
    await expect(runViewPage.jobTabs, "Plan, the tests, Report").toHaveCount(3);
    for (const tab of await runViewPage.jobTabs.all()) {
      await tab.click();
      await expect(tab, "the tab is marked").toHaveAttribute(
        "aria-selected",
        "true",
      );
      await expect(runViewPage.logText, "its output").not.toBeEmpty();
    }
  });

  await test.step("Run again asks first", async () => {
    await runViewPage.runAgainButton.click();
    await expect(question.title, "the same flow").toHaveText("Run Cards?");
    await question.notNowButton.click();
    await expect(question.root, "Not now closes it").toBeHidden();
  });

  await test.step("Open on GitHub leads to GitHub", async () => {
    await expect(
      runViewPage.gitHubLink,
      "a page on github.com",
    ).toHaveAttribute("href", /^https:\/\/github\.com\//);
  });

  await test.step("History goes back to the list", async () => {
    await runViewPage.historyButton.click();
    await expect(historyPage.root, "the list of runs").toBeVisible();
  });
});
