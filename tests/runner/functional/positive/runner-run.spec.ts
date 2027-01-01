// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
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
  openRunTab,
  startRun,
} from "../../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunQuestion } from "../../../../framework/runner/pom/shell/RunQuestion";
import { RunPage } from "../../../../framework/runner/pom/RunPage";
import { RunViewPage } from "../../../../framework/runner/pom/RunViewPage";

// Starting a run and watching it: the question before it starts, the run page
// as it goes, what failed, and cancelling.

test.describe("Starting a run", () => {
  // Run asks a question first (what, how many tests, where, which browser,
  // how long); Cancel and Escape both close it and start nothing.
  test("asks first, and the question can be declined", async ({ page }) => {
    expected(
      "'Run Sanity Test?' with the catalog's test count, Pipeline build, Chromium, minutes; Cancel and Escape each close it with no run page",
    );
    const question = new RunQuestion(page);
    const runPage = new RunPage(page);
    const runViewPage = new RunViewPage(page);

    await openRunTab(page);
    await runPage.runButton("group-sanity").click();

    // The question and its details.
    const dialog = question.root;
    await expect(dialog).toBeVisible();
    await expect(question.title).toHaveText("Run Sanity Test?");
    // From the catalog, not typed here: the suite covers every sanity test.
    await expect(question.tests).toHaveText(
      `${flowById("group-sanity").testCount} tests`,
    );
    await expect(question.where).toContainText("Pipeline build");
    await expect(question.browser).toHaveText("Chromium");
    await expect(question.estimate).toContainText("minute");

    // Cancel: closed, nothing started.
    await question.notNowButton.click();
    await expect(dialog).toBeHidden();
    await expect(runViewPage.root).toBeHidden();

    // Escape is the other way out, and starts nothing either.
    await runPage.runButton("group-sanity").click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(runViewPage.root).toBeHidden();
  });

  // A k6 load test opens no browser, so its question names none: the box
  // said "Browser: Chromium" for one until 2026-11-20, seen in the k6 GIF.
  test("a load test's question names no browser", async ({ page }) => {
    expected(
      "'Run Load Test?' saying it is a k6 load test with no browser, and no Browser row; Sanity Test's question still has one",
    );
    const question = new RunQuestion(page);
    const runPage = new RunPage(page);

    await openRunTab(page);
    await runPage.runButton("group-perf-load").click();
    const dialog = question.root;
    await expect(dialog, "the question is open").toBeVisible();
    await expect(question.title).toHaveText("Run Load Test?");
    await expect(
      question.tests,
      "it says what runs: k6, no browser",
    ).toContainText("k6 load test");
    await expect(
      question.browser,
      "no Browser row for a load test",
    ).toHaveCount(0);
    fact("browser row", "none");
    await question.notNowButton.click();
    await expect(dialog).toBeHidden();

    // A browser suite keeps its Browser row.
    await runPage.runButton("group-sanity").click();
    await expect(
      question.browser,
      "Sanity Test still names its browser",
    ).toHaveText("Chromium");
    await page.keyboard.press("Escape");
  });

  // A run page shows the run going, then that it passed, with its files and logs.
  test("shows the run as it goes, then that every test passed", async ({
    page,
  }) => {
    expected(
      "'Sanity Test' running with 3 steps and a Cancel button; then Passed, every step ok, 'Every test passed.', the reason, 3 artifacts and 3 log tabs",
    );
    const runViewPage = new RunViewPage(page);

    const reason = uniqueReason("passing");
    await startRun(page, "group-sanity", reason);

    // While it runs.
    await expect(runViewPage.title).toHaveText("Sanity Test");
    await expectOutcome(page, /Running|Queued/);
    await expect(runViewPage.steps).toHaveCount(3);
    await expect(runViewPage.cancelButton).toBeVisible();

    // Once it has passed.
    await expectOutcome(page, "Passed");
    for (const step of await runViewPage.steps.all()) {
      await expect(step).toHaveAttribute("data-state", "ok");
    }
    await expect(runViewPage.cancelButton).toBeHidden();
    await expect(runViewPage.counts).toContainText("passed");
    await expect(runViewPage.results).toContainText("Every test passed.");
    await expect(runViewPage.facts).toContainText(reason);

    // The files the run left, including the one this page reads.
    await expect(runViewPage.fileRows).toHaveCount(3);
    await expect(runViewPage.files).toContainText("remote-test-results");

    // Console output, one job at a time: Plan, the shard, Report.
    await expect(runViewPage.jobTabs).toHaveCount(3);
    await expect(runViewPage.logText).toBeVisible();
  });

  // A failed run names each failed test with its file and its own error.
  test("names the tests that failed, in their own words", async ({ page }) => {
    expected(
      "Failed, the Tests step bad; 2 failures, the first 'check 1' in tests/e2e/smoke/ with Expected 200 / Received 500; counts say 2 failed",
    );
    const runViewPage = new RunViewPage(page);

    // A reason containing [stub:fail] makes the stub run fail. Its own suite,
    // never one another test in this file runs at the same time: a run page
    // opens the newest run of its suite, so two tests on one suite can open
    // each other's run.
    await startRun(page, "group-smoke", uniqueReason("[stub:fail]"));

    await expectOutcome(page, "Failed");
    await expect(runViewPage.step("Tests")).toHaveAttribute(
      "data-state",
      "bad",
    );

    // The failures, in their own words.
    await expect(runViewPage.failures).toHaveCount(2);
    const first = runViewPage.failures.first();
    await expect(first).toContainText("check 1");
    await expect(first).toContainText("tests/e2e/smoke/");
    await expect(first).toContainText("Expected: 200");
    await expect(first).toContainText("Received: 500");
    await expect(runViewPage.counts).toContainText("2");
    await expect(runViewPage.counts).toContainText("failed");
  });

  // A running run can be cancelled from its page.
  test("can be cancelled while it runs", async ({ page }) => {
    expected(
      "running, then Cancelled after Cancel; the button gone and a note saying cancelled",
    );
    const runViewPage = new RunViewPage(page);

    await startRun(page, "group-regression", uniqueReason("cancel me"));

    await expectOutcome(page, /Running|Queued/);
    await runViewPage.cancelButton.click();

    await expectOutcome(page, "Cancelled");
    await expect(runViewPage.cancelButton).toBeHidden();
    await expect(runViewPage.outcomeNote).toContainText("cancelled");
  });

  // "Run again" opens the same question for the same flow.
  test("Run again asks the same question", async ({ page }) => {
    expected(
      "after Passed, Run again asks 'Run End-to-End (E2E) Test?'; Cancel closes it",
    );
    const question = new RunQuestion(page);
    const runViewPage = new RunViewPage(page);

    await startRun(page, "group-e2e", uniqueReason("again"));
    await expectOutcome(page, "Passed");

    await runViewPage.runAgainButton.click();
    await expect(question.root).toBeVisible();
    await expect(question.title).toHaveText("Run End-to-End (E2E) Test?");
    await question.notNowButton.click();
    await expect(question.root).toBeHidden();
  });

  // A unit-test run has no results file; the page says it passed and explains the missing file.
  test("a unit-test run passes without a results file, and says so", async ({
    page,
  }) => {
    expected(
      "Passed, 'Every test passed.', and a note that there is no results file",
    );
    const runViewPage = new RunViewPage(page);

    await startRun(page, "group-unit", uniqueReason("unit"));
    await expectOutcome(page, "Passed");

    await expect(runViewPage.results).toContainText("Every test passed.");
    await expect(runViewPage.noResults).toContainText("no results file");
  });
});
