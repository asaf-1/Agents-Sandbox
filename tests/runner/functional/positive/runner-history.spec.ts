// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The catalog, one flow of the catalog and a reason nobody else uses.
import {
  catalog,
  flowById,
  uniqueReason,
} from "../../../../framework/helpers/runner";
// The steps these tests share with others.
import {
  expectOutcome,
  openRunner,
  startRun,
} from "../../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../../framework/runner/pom/shell/RunnerShell";
import { DashboardPage } from "../../../../framework/runner/pom/DashboardPage";
import { RunViewPage } from "../../../../framework/runner/pom/RunViewPage";
import { HistoryPage } from "../../../../framework/runner/pom/HistoryPage";

// History and the Dashboard: finding a run again, filtering, and opening it.

test.describe("History", () => {
  // A run just started shows in History under its reason, and opens again.
  test("lists the run just started, newest first, and opens it", async ({
    page,
  }) => {
    expected(
      "one History row with the reason, titled with the suite's name from the catalog, flow group-nonfunctional; opening it shows the reason",
    );
    const runViewPage = new RunViewPage(page);
    const historyPage = new HistoryPage(page);

    // Start a run with a reason nobody else uses.
    const reason = uniqueReason("find me");
    await startRun(page, "group-nonfunctional", reason);
    await expectOutcome(page, /Running|Queued|Passed/);

    // Back to History.
    await runViewPage.historyButton.click();
    await expect(historyPage.root).toBeVisible();

    // Other tests start runs too, so the row is found by its own reason.
    const row = historyPage.rowWithReason(reason);
    await expect(row).toHaveCount(1);
    // The suite's name from the catalog, not typed here (it was "Performance
    // and accessibility" until the suites were renamed, 2026-11-20).
    await expect(historyPage.titleIn(row)).toHaveText(
      flowById("group-nonfunctional").label,
    );
    await expect(historyPage.flowIdIn(row)).toHaveText("group-nonfunctional");

    // Open it again.
    await historyPage.viewButtonIn(row).click();
    await expect(runViewPage.root).toBeVisible();
    await expect(runViewPage.facts).toContainText(reason);
  });

  // History filters by outcome and searches by person, with an empty state.
  test("filters by outcome and by person", async ({ page }) => {
    expected(
      "'passed' shows only passed rows; 'cancelled' only cancelled; 'sam' only sam's rows; 'nobody-ran-this' shows 'No run matches'",
    );
    const shell = new RunnerShell(page);
    const historyPage = new HistoryPage(page);

    await openRunner(page);
    await shell.tab("history").click();
    await expect(historyPage.rows.first()).toBeVisible();

    // Only passed runs.
    await historyPage.outcomeSelect.selectOption("passed");
    const passed = historyPage.rows;
    expect(await passed.count()).toBeGreaterThan(0);
    for (const row of await passed.all()) {
      await expect(row).toHaveAttribute("data-outcome", "passed");
    }

    // Only cancelled runs.
    await historyPage.outcomeSelect.selectOption("cancelled");
    for (const row of await historyPage.rows.all()) {
      await expect(row).toHaveAttribute("data-outcome", "cancelled");
    }

    // The seeded history has two runs by sam.
    await historyPage.outcomeSelect.selectOption("");
    await historyPage.search.fill("sam");
    const bySam = historyPage.rows;
    expect(await bySam.count()).toBeGreaterThan(0);
    for (const row of await bySam.all()) {
      await expect(historyPage.startedByIn(row)).toHaveText("sam");
    }

    // A name nobody has.
    await historyPage.search.fill("nobody-ran-this");
    await expect(historyPage.nothingMatches).toBeVisible();
    await expect(historyPage.nothingMatches).toContainText("No run matches");
  });
});

test.describe("The Dashboard", () => {
  // The Dashboard counts runs and flows, lists recent runs, and opens one.
  test("counts the runs and opens a recent one", async ({ page }) => {
    expected(
      "a total, the flow count from the catalog, one quick row per curated suite in the catalog; a recent run opens with 3 rail steps",
    );
    const dashboardPage = new DashboardPage(page);
    const runViewPage = new RunViewPage(page);

    await openRunner(page);

    await expect(dashboardPage.totalRuns).not.toHaveText("—");
    // From the committed catalog, not a number typed here: it went stale at
    // 139 when the catalog grew.
    await expect(dashboardPage.flows).toHaveText(
      String(catalog().flows.length),
    );
    // One quick row per curated suite, counted from the catalog too: it was
    // typed as 10 until the six load-test suites arrived (2026-11-20).
    await expect(dashboardPage.suiteRows).toHaveCount(
      catalog().flows.filter((flow: { kind: string }) => flow.kind === "group")
        .length,
    );

    // Open the newest run.
    await dashboardPage.viewButtons.first().click();
    await expect(runViewPage.root).toBeVisible();
    await expect(runViewPage.steps).toHaveCount(3);
  });
});
