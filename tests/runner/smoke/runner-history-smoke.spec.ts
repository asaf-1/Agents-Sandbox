// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../framework/runner/pom/shell/RunnerShell";
import { HistoryPage } from "../../../framework/runner/pom/HistoryPage";

// The smoke test of the runner's History screen (#/history): it renders, every part
// is in its place, and nothing goes wrong on the way. Nothing is pressed here; that
// is runner-history-sanity.spec.ts.

test("the History screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "an administrator: the heading, the tabs, the search, the outcome drop-down, and the starter runs, each with View, Run again and Logs; no error in the page, the console or the network",
  );
  const shell = new RunnerShell(page);
  const historyPage = new HistoryPage(page);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the tabs", async () => {
    await historyPage.goto();
    await expect(historyPage.heading, "the heading names it").toHaveText(
      "History",
    );
    await expect(shell.tabs, "the tabs are there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(shell.repo, "the header says where runs go").toHaveText(
      "asaf-1/Agents-Sandbox",
    );
    await expect(historyPage.count, "how many runs").toHaveText(/^\d+ runs$/);
    await expect(historyPage.search, "the search").toBeVisible();
    await expect(
      historyPage.outcomeSelect,
      "the outcome drop-down",
    ).toBeVisible();
    await expect(historyPage.table, "the table").toBeVisible();
    await expect(
      historyPage.titleIn(historyPage.rowsStartedBy("maya").last()),
      "a run has its suite's name, not its id",
    ).not.toHaveText(/^(group|spec)-/);
    await expect(
      historyPage.viewButtonIn(historyPage.rowsStartedBy("maya").first()),
      "View",
    ).toBeEnabled();
    await expect(
      historyPage.runAgainButtonIn(historyPage.rowsStartedBy("maya").first()),
      "Run again",
    ).toBeEnabled();
    await expect(
      historyPage.logsButtonIn(historyPage.rowsStartedBy("maya").first()),
      "Logs",
    ).toBeEnabled();
    await expect(historyPage.nothingMatches, "no empty line").toBeHidden();
    await expect(historyPage.refreshButton, "Refresh").toBeEnabled();
    await expect(historyPage.status, "no problem shown").toBeEmpty();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
