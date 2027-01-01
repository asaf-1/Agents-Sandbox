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
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../framework/runner/pom/shell/RunnerShell";
import { ReportsPage } from "../../../framework/runner/pom/ReportsPage";

// The smoke test of the runner's Reports screen (#/reports): it renders, every part
// is in its place, and nothing goes wrong on the way. Nothing is pressed here; that
// is runner-reports-sanity.spec.ts.

// The test has a runner of its own: this screen reads only the 20 latest runs,
// so runs that other tests start would push the starter ones out.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT });
test.beforeEach(async ({ page }) => signInOwner(page.request));

test("the Reports screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "an administrator: the heading, the tabs, four filters, four figures filled in, and six charts drawn; no error in the page, the console or the network",
  );
  const shell = new RunnerShell(page);
  const reportsPage = new ReportsPage(page);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the tabs", async () => {
    await reportsPage.goto();
    await expect(reportsPage.heading, "the heading names it").toHaveText(
      "Reports",
    );
    await expect(shell.tabs, "the tabs are there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(reportsPage.runs, "how many runs").toHaveText(/^\d+$/, {
      timeout: 20_000,
    });
    await expect(reportsPage.period, "the period").toHaveText("last 14 days");
    await expect(
      reportsPage.periodSelect,
      "the period's drop-down",
    ).toBeVisible();
    await expect(reportsPage.flowSelect, "the flow's").toBeVisible();
    await expect(reportsPage.startedBySelect, "who started it").toBeVisible();
    await expect(reportsPage.outcomeSelect, "the outcome's").toBeVisible();
    await expect(reportsPage.passRate, "the pass rate").toHaveText(/^\d+%$/);
    await expect(reportsPage.tests, "how many tests").toHaveText(/^[\d,]+$/);
    await expect(reportsPage.averageRun, "the average run").toHaveText(
      /\d+[ms]/,
    );
    await expect(
      reportsPage.legendOf(reportsPage.resultsChart),
      "Test results",
    ).toHaveCount(4);
    await expect(
      reportsPage.legendOf(reportsPage.reasonsChart),
      "Why tests failed",
    ).not.toHaveCount(0);
    await expect(
      reportsPage.drawingOf(reportsPage.passRateChart),
      "Pass rate, run by run",
    ).toBeVisible();
    await expect(
      reportsPage.drawingOf(reportsPage.testsChart),
      "Tests per run",
    ).toBeVisible();
    await expect(
      reportsPage.drawingOf(reportsPage.durationChart),
      "How long runs took",
    ).toBeVisible();
    await expect(reportsPage.flowBars, "Failures by flow").not.toHaveCount(0);
    await expect(reportsPage.refreshButton, "Refresh").toBeEnabled();
    await expect(reportsPage.error, "no problem shown").toBeEmpty();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
