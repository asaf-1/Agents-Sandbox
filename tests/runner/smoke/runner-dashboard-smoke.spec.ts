// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The administrator, and the catalog.
import { ADMIN, catalog, countByKind } from "../../../framework/helpers/runner";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../framework/runner/pom/shell/RunnerShell";
import { DashboardPage } from "../../../framework/runner/pom/DashboardPage";

// The smoke test of the runner's Dashboard screen (#/dashboard): it renders, every part
// is in its place, and nothing goes wrong on the way. Nothing is pressed here; that
// is runner-dashboard-sanity.spec.ts.

test("the Dashboard screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "an administrator: the heading, the tabs, the four figures filled in, a row per suite, five recent runs, and the header with its target; no error in the page, the console or the network",
  );
  const shell = new RunnerShell(page);
  const dashboardPage = new DashboardPage(page);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the tabs", async () => {
    await dashboardPage.goto();
    await expect(dashboardPage.heading, "the heading names it").toHaveText(
      "Dashboard",
    );
    await expect(shell.tabs, "the tabs are there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(shell.username, "who is signed in").toHaveText(ADMIN.username);
    await expect(shell.target, "where runs go").toBeVisible();
    await expect(shell.stubFlag, "and that they are pretend").toBeVisible();
    await expect(dashboardPage.totalRuns, "how many runs").toHaveText(/^\d+$/);
    await expect(dashboardPage.passRate, "how many passed").toHaveText(
      /^\d+%$/,
    );
    await expect(dashboardPage.activeRuns, "how many are running").toHaveText(
      /^\d+$/,
    );
    await expect(
      dashboardPage.flows,
      "how many things there are to run",
    ).toHaveText(String(catalog().flows.length));
    await expect(dashboardPage.suiteRows, "one row per suite").toHaveCount(
      countByKind("group"),
    );
    await expect(dashboardPage.recentRuns, "the five latest runs").toHaveCount(
      5,
    );
    await expect(dashboardPage.refreshButton, "Refresh").toBeEnabled();
    await expect(
      shell.sessionLength,
      "the footer says how long a session lasts",
    ).toContainText("Session length");
    await expect(dashboardPage.error, "no problem shown").toBeEmpty();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
