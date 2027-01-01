// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// axe-core's Playwright runner, which checks a page for accessibility problems.
import AxeBuilder from "@axe-core/playwright";
// The type of a browser page.
import { type Page } from "@playwright/test";
// A signed-out start, and a reason nobody else uses.
import { SIGNED_OUT, uniqueReason } from "../../../framework/helpers/runner";
// A runner of the test's own, and its owner.
import {
  ownRunner,
  signInOwner,
  type OwnRunner,
} from "../../../framework/runner/ownRunner";
// The steps these tests share with others.
import {
  expectOutcome,
  openReportTab,
  openRunTab,
  reportReady,
  startRun,
} from "../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../framework/runner/pom/shell/RunnerShell";
import { RunQuestion } from "../../../framework/runner/pom/shell/RunQuestion";
import { RunPage } from "../../../framework/runner/pom/RunPage";
import { TriagePage } from "../../../framework/runner/pom/TriagePage";

// The runner is read all day by people who are not its authors. axe over the
// screens a colleague uses: the picker, the question, the run page, Reports and
// Triage.

// The serious and critical WCAG A/AA problems axe finds on the page.
async function seriousViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa"])
    .analyze();

  return results.violations.filter(
    (violation) =>
      violation.impact === "serious" || violation.impact === "critical",
  );
}

test.describe("Accessibility", () => {
  // The Run tab, and the question asked before a run starts.
  test("the picker and the question", async ({ page }) => {
    expected("no serious violations on the picker, nor on the run question");
    const question = new RunQuestion(page);
    const runPage = new RunPage(page);

    await openRunTab(page);
    expect(await seriousViolations(page)).toEqual([]);

    // Press Run on the sanity group to open the question.
    await runPage.runButton("group-sanity").click();
    await expect(question.root).toBeVisible();
    expect(await seriousViolations(page)).toEqual([]);
  });

  // The page of a finished run.
  test("the run page", async ({ page }) => {
    expected("the run passes, and its page has no serious violations");
    await startRun(page, "group-agents", uniqueReason("axe"));
    await expectOutcome(page, "Passed");
    expect(await seriousViolations(page)).toEqual([]);
  });
});

// A runner of the test's own: these two screens read only the 20 latest runs, so
// runs that other tests start would push the starter ones out.
const ownTest = test.extend<OwnRunner>(ownRunner);
ownTest.describe("Accessibility of the reports", () => {
  ownTest.use({ storageState: SIGNED_OUT });

  // Reports, and Triage with a test opened, have no serious axe problems.
  ownTest("Reports and Triage", async ({ page }) => {
    expected(
      "no serious violations on Reports, nor on Triage with a test opened",
    );
    const shell = new RunnerShell(page);
    const triagePage = new TriagePage(page);

    await signInOwner(page.request);
    await openReportTab(page, "reports");
    await reportReady(page);
    expect(await seriousViolations(page)).toEqual([]);

    await shell.tab("triage").click();
    await triagePage.openerOf(triagePage.failingTests.first()).click();
    expect(await seriousViolations(page)).toEqual([]);
  });
});
