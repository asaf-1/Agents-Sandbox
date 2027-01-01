// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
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
// The runner's API.
import { RunnerApi } from "../../../framework/runner/RunnerApi";
// The steps these tests share with others.
import { pressRefresh, reportReady } from "../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { ReportsPage } from "../../../framework/runner/pom/ReportsPage";

// The sanity test of the runner's Reports (#/reports): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is runner-reports-smoke.spec.ts.

// A runner of the test's own, so nothing pressed here is seen by another test.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT });

test("Reports' Refresh and four drop-downs work", async ({ page }) => {
  expected(
    "the owner: Refresh asks again; the period, the flow, who started it and the outcome each change the number of runs to what the runner's API counts for that choice",
  );
  const reportsPage = new ReportsPage(page);

  await signInOwner(page.request);
  await reportsPage.goto();
  await reportReady(page);

  await test.step("Refresh asks the runner again", async () => {
    await pressRefresh(page, reportsPage.refreshButton, "/api/reports");
  });

  // Each drop-down alone: what is picked, and the same question to the API.
  const all = Number(await reportsPage.runs.textContent());
  fact("runs in 14 days", all);
  for (const [name, select, choice, back, query] of [
    ["the period", reportsPage.periodSelect, "7d", "14d", "?window=7d"],
    [
      "the flow",
      reportsPage.flowSelect,
      "group-e2e",
      "",
      "?window=14d&flow=group-e2e",
    ],
    [
      "who started it",
      reportsPage.startedBySelect,
      "sam",
      "",
      "?window=14d&actor=sam",
    ],
    [
      "the outcome",
      reportsPage.outcomeSelect,
      "failed",
      "",
      "?window=14d&outcome=failed",
    ],
  ] as const) {
    await test.step(`${name}: ${choice}`, async () => {
      const report = await new RunnerApi(page.request).getReport({ query });
      const { runs } = (await report.json()).summary;
      fact(`${name}, ${choice}`, runs);
      expect(runs, "there are some, and fewer than all").toBeGreaterThan(0);
      expect(runs).toBeLessThan(all);
      await select.selectOption(choice);
      await expect(reportsPage.runs, "the page counts the same").toHaveText(
        String(runs),
      );
      await select.selectOption(back);
      await expect(reportsPage.runs, "and all of them again").toHaveText(
        String(all),
      );
    });
  }
});
