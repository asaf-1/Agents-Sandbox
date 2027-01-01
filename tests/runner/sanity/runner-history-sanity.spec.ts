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
  OWNER,
  ownRunner,
  signInOwner,
  type OwnRunner,
} from "../../../framework/runner/ownRunner";
// The steps these tests share with others.
import {
  findRun,
  pressRefresh,
  startRunByApi,
} from "../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunQuestion } from "../../../framework/runner/pom/shell/RunQuestion";
import { HistoryPage } from "../../../framework/runner/pom/HistoryPage";
import { RunViewPage } from "../../../framework/runner/pom/RunViewPage";

// The sanity test of the runner's History (#/history): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is runner-history-smoke.spec.ts.

// A runner of the test's own, so nothing pressed here is seen by another test,
// and a run that takes minutes, so it is still going when it is cancelled.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT, stepMs: "60000" });

test("History's buttons, drop-down and search work", async ({ page }) => {
  expected(
    "the owner: Cancel on a run that is going cancels it; Refresh asks again; the outcome drop-down and the search narrow the list; Logs opens a run's console output, job by job, and closes it; Run again asks first; View opens the run",
  );
  const question = new RunQuestion(page);
  const historyPage = new HistoryPage(page);
  const runViewPage = new RunViewPage(page);

  await signInOwner(page.request);
  const id = await startRunByApi(
    page.request,
    "group-regression",
    "sanity: history",
  );
  const passed = await findRun(
    page.request,
    "spec-app-react-bank-cards",
    "passed",
  );
  const going = historyPage.row(id);
  const finished = historyPage.row(passed);
  await historyPage.goto();

  await test.step("Cancel stops the run", async () => {
    await historyPage.cancelButtonIn(going).click();
    await expect(going, "it is cancelled").toHaveAttribute(
      "data-outcome",
      "cancelled",
      { timeout: 20_000 },
    );
    await expect(
      historyPage.cancelButtonIn(going),
      "nothing left to cancel",
    ).toBeHidden();
  });

  await test.step("Refresh asks the runner again", async () => {
    await pressRefresh(page, historyPage.refreshButton, "/api/runs");
  });

  await test.step("the drop-down and the search narrow the list", async () => {
    await historyPage.outcomeSelect.selectOption("cancelled");
    await expect(going, "the cancelled run stays").toBeVisible();
    await expect(finished, "the passed one goes").toHaveCount(0);
    await historyPage.outcomeSelect.selectOption("");
    await historyPage.search.fill(OWNER);
    await expect(historyPage.rows, "the one run the owner started").toHaveCount(
      1,
    );
    await historyPage.search.fill("");
    await expect(finished, "all of them again").toBeVisible();
  });

  await test.step("Logs opens the console output, and closes it", async () => {
    await historyPage.logsButtonIn(finished).click();
    await expect(historyPage.jobTabs(passed), "one tab per job").toHaveCount(3);
    await historyPage.jobTabs(passed).first().click();
    await expect(
      historyPage.jobTabs(passed).first(),
      "the first job is picked",
    ).toHaveAttribute("aria-selected", "true");
    await expect(historyPage.logText(passed), "its output").not.toBeEmpty();
    await historyPage.logsButtonIn(finished).click();
    await expect(historyPage.logs(passed), "closed again").toBeHidden();
  });

  await test.step("Run again asks first", async () => {
    await historyPage.runAgainButtonIn(finished).click();
    await expect(question.title, "the same flow").toHaveText("Run Cards?");
    await question.notNowButton.click();
    await expect(question.root, "Not now closes it").toBeHidden();
  });

  await test.step("View opens the run", async () => {
    await historyPage.viewButtonIn(finished).click();
    await expect(runViewPage.title, "its own page").toHaveText("Cards");
  });
});
