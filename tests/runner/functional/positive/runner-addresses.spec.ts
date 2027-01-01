// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The administrator, a signed-out start, one flow of the catalog and a reason
// nobody else uses.
import {
  ADMIN,
  SIGNED_OUT,
  flowById,
  uniqueReason,
} from "../../../../framework/helpers/runner";
// The steps these tests share with others.
import {
  otherBrowser,
  openRunner,
  runIdIn,
  startRun,
} from "../../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import {
  RunnerShell,
  TABS,
} from "../../../../framework/runner/pom/shell/RunnerShell";
import { SignInPage } from "../../../../framework/runner/pom/SignInPage";
import { DashboardPage } from "../../../../framework/runner/pom/DashboardPage";
import { RunViewPage } from "../../../../framework/runner/pom/RunViewPage";
import { HistoryPage } from "../../../../framework/runner/pom/HistoryPage";

// Every screen and every run has its own address after a "#", and the Running
// now line leads back to a run still going. Until 2026-11-26 the page wrote no
// address at all: a refresh landed on the Run tab, a new tab on the Dashboard,
// and Back left the runner, so a run's page was lost the moment anybody left it
// (Asaf, leaving a soak run). Each test starts its own short stub run and finds
// it by its id, because other tests start runs at the same time. What an
// address refuses: runner-addresses-negative.spec.ts.

// The quick suite every test here runs: the stub finishes it in a few seconds.
const FLOW = "group-smoke";

test.describe("Addresses", () => {
  // The run page's address survives a refresh.
  test("a run's page has its own address, and a refresh opens that same run again", async ({
    page,
  }) => {
    expected(
      "the run page's address is #/runs/<id>; after a refresh the same run page, the suite's name as its title, the same address",
    );
    const runViewPage = new RunViewPage(page);

    let id = "";

    await test.step("start a Smoke run", async () => {
      await startRun(page, FLOW, uniqueReason("address refresh"));
      id = runIdIn(page);
      fact("run", id);
      await expect(
        runViewPage.title,
        "the run page names the suite",
      ).toHaveText(flowById(FLOW).label);
    });

    await test.step("refresh the page", async () => {
      await page.reload();
      await expect(
        runViewPage.root,
        "the run page is open again after the refresh",
      ).toBeVisible();
      await expect(runViewPage.title, "it is the same run").toHaveText(
        flowById(FLOW).label,
      );
      expect(page.url(), "the address still names the run").toMatch(
        new RegExp(`#/runs/${id}$`),
      );
    });
  });

  // The address works in a browser tab that never saw the run.
  test("a run's address opened in a new browser tab shows that same run", async ({
    page,
    context,
  }) => {
    expected(
      "a second tab sent to #/runs/<id> opens that run's page, titled with the suite's name",
    );
    let id = "";

    await test.step("start a Smoke run", async () => {
      await startRun(page, FLOW, uniqueReason("address new tab"));
      id = runIdIn(page);
      fact("run", id);
    });

    await test.step("open its address in a new browser tab", async () => {
      const second = await context.newPage();
      const itsRun = new RunViewPage(second);
      await itsRun.goto(id);
      await expect(
        itsRun.root,
        "the new tab opens the run's page, not the Dashboard",
      ).toBeVisible();
      await expect(itsRun.title, "it is the same run").toHaveText(
        flowById(FLOW).label,
      );
      await second.close();
    });
  });

  // Back and Forward stay inside the runner.
  test("Back and Forward move between screens and a run's page without leaving the runner", async ({
    page,
  }) => {
    expected(
      "Dashboard > History > the run, then Back shows History, Back the Dashboard, Forward History, Forward the run again",
    );
    const shell = new RunnerShell(page);
    const dashboardPage = new DashboardPage(page);
    const runViewPage = new RunViewPage(page);
    const historyPage = new HistoryPage(page);

    const reason = uniqueReason("address back");
    let id = "";

    await test.step("start a Smoke run, then go Dashboard > History > View", async () => {
      await startRun(page, FLOW, reason);
      id = runIdIn(page);
      fact("run", id);

      await shell.tab("dashboard").click();
      await shell.tab("history").click();
      // Other tests start runs too, so the row is found by its own reason.
      const row = historyPage.rowWithReason(reason);
      await historyPage.viewButtonIn(row).click();
      await expect(runViewPage.root, "the run's page is open").toBeVisible();
    });

    await test.step("Back, Back", async () => {
      await page.goBack();
      await expect(
        historyPage.root,
        "Back from the run's page shows History",
      ).toBeVisible();
      expect(page.url(), "History's address").toMatch(/#\/history$/);

      await page.goBack();
      await expect(
        dashboardPage.root,
        "Back again shows the Dashboard, still inside the runner",
      ).toBeVisible();
      expect(page.url(), "the Dashboard's address").toMatch(/#\/dashboard$/);
    });

    await test.step("Forward, Forward", async () => {
      await page.goForward();
      await expect(historyPage.root, "Forward shows History").toBeVisible();

      await page.goForward();
      await expect(
        runViewPage.root,
        "Forward again shows the run's page",
      ).toBeVisible();
      expect(page.url(), "the run's address").toMatch(
        new RegExp(`#/runs/${id}$`),
      );
    });
  });

  // Leaving the runner altogether and pressing Back.
  test("going to another site and pressing Back returns to the run's page", async ({
    page,
  }) => {
    expected(
      "on a run's page, a visit to another page and then Back lands on the same run's page",
    );
    const runViewPage = new RunViewPage(page);

    let id = "";

    await test.step("start a Smoke run", async () => {
      await startRun(page, FLOW, uniqueReason("address other site"));
      id = runIdIn(page);
      fact("run", id);
    });

    await test.step("go to another page, then press Back", async () => {
      await page.goto("about:blank");
      await page.goBack();
      await expect(
        runViewPage.root,
        "Back returns to the run's page",
      ).toBeVisible();
      expect(page.url(), "the run's address").toMatch(
        new RegExp(`#/runs/${id}$`),
      );
    });
  });

  // Each tab's address, opened in a new browser tab, opens that tab.
  test("every tab has its own address, and that address opens the same tab in a new browser tab", async ({
    page,
    context,
  }) => {
    expected(
      "Dashboard, Run, History, Reports, Triage and Users each write #/<tab>, and a new tab sent there opens that tab",
    );
    const shell = new RunnerShell(page);

    await openRunner(page);

    for (const tab of TABS) {
      await test.step(`the ${tab} tab`, async () => {
        await shell.tab(tab).click();
        expect(page.url(), `the ${tab} tab writes its own address`).toMatch(
          new RegExp(`#/${tab}$`),
        );

        const second = await context.newPage();
        const its = new RunnerShell(second);
        await its.goto(`#/${tab}`);
        await expect(
          its.panel(tab),
          `a new tab sent to #/${tab} opens that tab`,
        ).toBeVisible();
        await expect(
          its.tab(tab),
          `the ${tab} tab is marked as the open one`,
        ).toHaveAttribute("aria-selected", "true");
        await second.close();
      });
    }
  });

  // Signed out, sign in, land on the run.
  test("a signed-out visitor sent a run's address signs in and lands on that run", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "a signed-out browser at #/runs/<id> shows the sign-in card; after signing in, that run's page",
    );

    let id = "";

    await test.step("start a Smoke run", async () => {
      await startRun(page, FLOW, uniqueReason("address sign in"));
      id = runIdIn(page);
      fact("run", id);
    });

    const visitor = await otherBrowser(browser, baseURL, SIGNED_OUT);
    const itsSignIn = new SignInPage(visitor.page);
    const itsRun = new RunViewPage(visitor.page);

    await test.step("a signed-out browser opens the run's address", async () => {
      await itsRun.goto(id);
      await expect(
        itsSignIn.root,
        "signed out, the sign-in card comes first",
      ).toBeVisible();
    });

    await test.step("sign in", async () => {
      fact("account", ADMIN.username);
      await itsSignIn.signIn(ADMIN.username, ADMIN.password);
      await expect(
        itsRun.root,
        "after signing in, the run's page the address named",
      ).toBeVisible();
      expect(visitor.page.url(), "the run's address").toMatch(
        new RegExp(`#/runs/${id}$`),
      );
    });

    await visitor.context.close();
  });
});

test.describe("Running now", () => {
  // The line under the tabs, while a run goes, and after it ends.
  test("a run still going is on the Running now line of another screen, Open leads back to it, and it leaves the line when it ends", async ({
    page,
  }) => {
    expected(
      "on Reports, a row for the run with the suite's name and 'Running'/'Queued', its Open link opens the run's page (where the line is hidden); back on Reports the row goes once the run ends",
    );
    const shell = new RunnerShell(page);
    const runViewPage = new RunViewPage(page);

    let id = "";

    await test.step("start a Smoke run", async () => {
      await startRun(page, FLOW, uniqueReason("running now"));
      id = runIdIn(page);
      fact("run", id);
      await expect(
        shell.liveRuns,
        "the line is hidden on a run's own page",
      ).toBeHidden();
    });

    // Other tests' runs can be on the line too, so the row is found by its id.
    const row = shell.liveRun(id);

    await test.step("go to Reports", async () => {
      await shell.tab("reports").click();
      await expect(
        row,
        "the run is on the Running now line of a screen that shows no runs",
      ).toBeVisible();
      await expect(shell.liveRunName(id), "the row names the suite").toHaveText(
        flowById(FLOW).label,
      );
      await expect(
        shell.liveRunTime(id),
        "the row says how long it has been going",
      ).toHaveText(/^(Running|Queued) /);
    });

    await test.step("press Open on its row", async () => {
      await shell.liveRunOpen(id).click();
      await expect(
        runViewPage.root,
        "Open leads back to the run's page",
      ).toBeVisible();
      expect(page.url(), "the run's address").toMatch(
        new RegExp(`#/runs/${id}$`),
      );
    });

    await test.step("back on Reports, wait for the run to end", async () => {
      await shell.tab("reports").click();
      // The stub ends a run in about eight seconds; the line refreshes every
      // five.
      await expect(
        row,
        "a finished run leaves the line (History keeps it)",
      ).toHaveCount(0, { timeout: 20_000 });
    });
  });
});
