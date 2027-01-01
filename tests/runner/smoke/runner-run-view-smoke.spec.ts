// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The newest run of a flow that ended one way.
import { findRun } from "../../../framework/runner/steps";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../framework/runner/pom/shell/RunnerShell";
import { RunViewPage } from "../../../framework/runner/pom/RunViewPage";

// The smoke test of the runner's run screen (#/runs/<id>): it renders, every part
// is in its place, and nothing goes wrong on the way. Nothing is pressed here; that
// is runner-run-view-sanity.spec.ts.

// A page of the bank's tests: one run of it is in the starter history.
const FLOW = "spec-app-react-bank-cards";

test("the run screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "an administrator, on a run that passed: the suite's name, its three steps, its facts, the result, its files and its console output; no error in the page, the console or the network",
  );
  const shell = new RunnerShell(page);
  const runViewPage = new RunViewPage(page);

  // A run of the starter history that nothing else touches.
  const id = await findRun(page.request, FLOW, "passed");
  fact("run", id);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the tabs", async () => {
    await runViewPage.goto(id);
    await expect(runViewPage.title, "the heading names it").toHaveText("Cards");
    await expect(shell.tabs, "the tabs are there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(runViewPage.outcome, "how it ended").toHaveText("Passed");
    await expect(runViewPage.subtitle, "who started it").toContainText(
      "started by maya",
    );
    await expect(runViewPage.steps, "Plan, Tests and Report").toHaveCount(3);
    await expect(runViewPage.facts, "its facts").toContainText(FLOW);
    await expect(runViewPage.results, "its result").toContainText(
      "Every test passed.",
    );
    await expect(runViewPage.counts, "its counts").toContainText("passed");
    await expect(runViewPage.fileRows, "its files").not.toHaveCount(0);
    await expect(runViewPage.jobTabs, "one tab per job").toHaveCount(3);
    await expect(runViewPage.logText, "the console output").not.toBeEmpty();
    await expect(runViewPage.historyButton, "back to History").toBeVisible();
    await expect(runViewPage.runAgainButton, "Run again").toBeEnabled();
    await expect(runViewPage.gitHubLink, "Open on GitHub").toBeVisible();
    await expect(runViewPage.cancelButton, "nothing to cancel").toBeHidden();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
