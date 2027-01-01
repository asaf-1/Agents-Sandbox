// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test as base,
} from "../../../../framework/fixtures/resultBlock";
// Node's file tools.
import fs from "node:fs";
// The suites.
import { groups } from "../../../../framework/helpers/runner";
// A signed-out start.
import { SIGNED_OUT } from "../../../../framework/helpers/runner";
// A runner of the test's own, and its owner.
import {
  ownRunner,
  signInOwner,
  type OwnRunner,
} from "../../../../framework/runner/ownRunner";
// The steps these tests share with others.
import { openReportTab, reportReady } from "../../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../../framework/runner/pom/shell/RunnerShell";
import { ReportsPage } from "../../../../framework/runner/pom/ReportsPage";
import { TriagePage } from "../../../../framework/runner/pom/TriagePage";

// The Reports and Triage tabs against the stub's two weeks of starter runs: each
// figure is there, filters narrow it, and the downloads hold what the page shows.

// Each test has a runner of its own: these screens read only the 20 latest runs,
// so runs that other tests start would push the starter ones out.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT });
test.beforeEach(async ({ page }) => signInOwner(page.request));

// A number from shown text, ignoring commas and labels.
function count(text: string | null): number {
  return Number(String(text).replace(/[^\d]/g, ""));
}

test.describe("Reports", () => {
  // The figures (runs, pass rate, tests, time) and every chart are drawn.
  test("shows the period's figures and draws every chart", async ({ page }) => {
    expected(
      "over 10 runs, a % pass rate, a test count, a duration; the outcomes donut with 4 legend items; over 2 categories; the pass-rate, tests, duration and flows charts drawn",
    );
    const reportsPage = new ReportsPage(page);

    await openReportTab(page, "reports");
    await reportReady(page);

    // The figures across the top.
    expect(count(await reportsPage.runs.textContent())).toBeGreaterThan(10);
    await expect(reportsPage.passRate).toHaveText(/^\d+%$/);
    await expect(reportsPage.tests).toHaveText(/^[\d,]+$/);
    await expect(reportsPage.averageRun).toHaveText(/\d+[ms]/);

    // The test-results donut: four ways a test ends, each with a share.
    const outcomes = reportsPage.resultsChart;
    await expect(reportsPage.legendOf(outcomes)).toHaveCount(4);
    await expect(reportsPage.legendLine(outcomes, "failed")).toContainText(
      /\d+ · (\d+|<1)%/,
    );

    // The seeded history has failures of several kinds.
    expect(
      await reportsPage.legendOf(reportsPage.reasonsChart).count(),
    ).toBeGreaterThan(2);

    // The pass-rate, tests, duration and flows charts.
    await expect(reportsPage.passRatePoints.first()).toBeVisible();
    expect(await reportsPage.testBars.count()).toBeGreaterThan(5);
    await expect(
      reportsPage.drawingOf(reportsPage.durationChart),
    ).toBeVisible();
    expect(await reportsPage.flowBars.count()).toBeGreaterThan(1);
  });

  // Filtering by flow and period narrows the figures, and Triage opens with
  // the same filters, in its downloads too.
  test("filters narrow every figure, and the period carries to Triage", async ({
    page,
  }) => {
    expected(
      "group-e2e: 3 runs and 1 flow bar; then 1 day: 0 runs and an empty donut; Triage on 1d and group-e2e, its CSV link carrying both, no failing tests",
    );
    const shell = new RunnerShell(page);
    const reportsPage = new ReportsPage(page);
    const triagePage = new TriagePage(page);

    await openReportTab(page, "reports");
    await reportReady(page);
    const all = count(await reportsPage.runs.textContent());
    fact("all runs", all);

    // group-e2e: three seeded runs, all older than a day, none started by
    // another spec.
    await reportsPage.flowSelect.selectOption("group-e2e");
    await expect(reportsPage.runs).toHaveText("3");
    expect(all).toBeGreaterThan(3);
    await expect(reportsPage.flowBars).toHaveCount(1);

    // The last day only: none.
    await reportsPage.periodSelect.selectOption("1d");
    await expect(reportsPage.runs).toHaveText("0");
    await expect(reportsPage.emptyIn(reportsPage.resultsChart)).toBeVisible();

    // One set of filters for both tabs: Triage opens on the same choice, and
    // its downloads carry it.
    await shell.tab("triage").click();
    await expect(triagePage.periodSelect).toHaveValue("1d");
    await expect(triagePage.flowSelect).toHaveValue("group-e2e");
    await expect(triagePage.csvLink).toHaveAttribute(
      "href",
      /format=csv&window=1d&flow=group-e2e/,
    );
    await expect(triagePage.emptyIn(triagePage.failingList)).toBeVisible();
  });
});

test.describe("Triage", () => {
  // Failing tests are ranked by how often they failed, each with its kind and
  // similar known problems; flaky tests and grouped failures are listed too.
  test("ranks failing tests, each with its kind and similar known problems", async ({
    page,
  }) => {
    expected(
      "the first failing test has a category; failed-run counts sorted high to low; opened, it shows the message and similar problems with scores; a flaky item; a group; over 2 categories",
    );
    const triagePage = new TriagePage(page);

    await openReportTab(page, "triage");

    // The first failing test, with its category.
    const first = triagePage.failingTests.first();
    await expect(first).toBeVisible({ timeout: 20_000 });
    await expect(triagePage.kindOf(first)).toBeVisible();

    // Most runs first.
    const runs = await triagePage.runsFailed.allTextContents();
    fact("failed runs", runs);
    expect(runs.map(Number)).toEqual(
      [...runs.map(Number)].sort((a, b) => b - a),
    );

    // Opened: its message and the similar known problems, each scored.
    await triagePage.openerOf(first).click();
    await expect(triagePage.messageOf(first)).toBeVisible();
    await expect(triagePage.similarTo(first)).toBeVisible();
    expect(await triagePage.similarItems(first).count()).toBeGreaterThan(0);
    await expect(triagePage.similarItems(first).first()).toContainText(
      /score \d/,
    );

    // The flaky list, the groups, and the categories.
    await expect(triagePage.flakyTests.first()).toBeVisible();
    await expect(triagePage.groups.first()).toContainText(
      /Expected|Error|timeout/i,
    );
    expect(await triagePage.kinds.count()).toBeGreaterThan(2);
  });

  // The HTML download is a script-free report grouped by category; the CSV
  // has the right header and rows.
  test("downloads an HTML report grouped by category, and a CSV", async ({
    page,
  }) => {
    expected(
      "test-triage-<date>.html with its title, explanations and similar problems, no <script>, over 2 category sections; a .csv with the header and over 5 lines",
    );
    const triagePage = new TriagePage(page);

    await openReportTab(page, "triage");
    await expect(triagePage.failingTests.first()).toBeVisible({
      timeout: 20_000,
    });

    // The HTML report.
    const [html] = await Promise.all([
      page.waitForEvent("download"),
      triagePage.htmlLink.click(),
    ]);
    expect(html.suggestedFilename()).toMatch(
      /^test-triage-\d{4}-\d{2}-\d{2}\.html$/,
    );
    const page1 = fs.readFileSync(await html.path(), "utf8");
    expect(page1).toContain("<h1>Test triage report</h1>");
    expect(page1).toContain("What it usually means:");
    expect(page1).toContain("Similar known problems");
    expect(page1).not.toContain("<script");
    expect(page1.match(/<section class="category">/g)?.length).toBeGreaterThan(
      2,
    );

    // The CSV.
    const [csv] = await Promise.all([
      page.waitForEvent("download"),
      triagePage.csvLink.click(),
    ]);
    expect(csv.suggestedFilename()).toMatch(/\.csv$/);
    const lines = fs
      .readFileSync(await csv.path(), "utf8")
      .trim()
      .split(/\r\n/);
    fact("csv lines", lines.length);
    expect(lines[0].replace(/^﻿/, "")).toBe(
      "run,date,flow,started_by,test,file,line,status,category,message",
    );
    expect(lines.length).toBeGreaterThan(5);
  });
});
