// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// How many flows of a kind the catalog has.
import { countByKind } from "../../../framework/helpers/runner";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../framework/runner/pom/shell/RunnerShell";
import { RunPage } from "../../../framework/runner/pom/RunPage";

// The smoke test of the runner's Run screen (#/run): it renders, every part
// is in its place, and nothing goes wrong on the way. Nothing is pressed here; that
// is runner-run-sanity.spec.ts.

test("the Run screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "an administrator: the heading, the tabs, the three levels, the two drop-downs, the search, a row per suite, and the options folded in one line; no error in the page, the console or the network",
  );
  const shell = new RunnerShell(page);
  const runPage = new RunPage(page);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the tabs", async () => {
    await runPage.goto();
    await expect(runPage.heading, "the heading names it").toHaveText(
      "Pick what to run",
    );
    await expect(shell.tabs, "the tabs are there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(runPage.count, "how many suites").toHaveText(
      `${countByKind("group")} suites`,
    );
    await expect(runPage.levelButton("group"), "Suites").toBeVisible();
    await expect(runPage.levelButton("spec"), "Pages").toBeVisible();
    await expect(runPage.levelButton("suite"), "Single checks").toBeVisible();
    await expect(runPage.levelNote, "what the level means").not.toBeEmpty();
    await expect(runPage.typeSelect, "the first drop-down").toBeVisible();
    await expect(runPage.headingSelect, "the second drop-down").toBeVisible();
    await expect(runPage.search, "the search").toBeVisible();
    await expect(runPage.rows, "one row per suite").toHaveCount(
      countByKind("group"),
    );
    await expect(
      runPage.runButton("group-smoke"),
      "Run on a suite",
    ).toBeEnabled();
    await expect(
      runPage.optionsSummary,
      "the options in one line",
    ).toContainText("Chromium");
    await expect(runPage.browser, "the options are folded").toBeHidden();
    await expect(runPage.refreshButton, "Refresh").toBeEnabled();
    await expect(runPage.error, "no problem shown").toBeHidden();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
