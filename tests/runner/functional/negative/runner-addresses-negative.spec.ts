// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The plain user's saved session.
import { USER_STATE } from "../../../../framework/helpers/runner";
// The steps these tests share with others.
import { otherBrowser } from "../../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../../framework/runner/pom/shell/RunnerShell";
import { DashboardPage } from "../../../../framework/runner/pom/DashboardPage";
import { RunViewPage } from "../../../../framework/runner/pom/RunViewPage";
import { HistoryPage } from "../../../../framework/runner/pom/HistoryPage";

// Addresses that lead nowhere: a screen this person may not see, a run that
// does not exist, and an address that names nothing. The ones that work:
// runner-addresses.spec.ts.

test.describe("Addresses that lead nowhere", () => {
  // An admin-only address, for a plain user.
  test("a plain user sent the Users address gets the Dashboard, and the address says so", async ({
    browser,
    baseURL,
  }) => {
    expected(
      "runner-user at #/users sees the Dashboard, no Users tab, and the address #/dashboard",
    );
    const user = await otherBrowser(browser, baseURL, USER_STATE);
    const itsShell = new RunnerShell(user.page);

    await test.step("open #/users as the plain user", async () => {
      await itsShell.goto("#/users");
      await expect(
        itsShell.panel("dashboard"),
        "a tab this person does not have falls back to the Dashboard",
      ).toBeVisible();
      await expect(
        itsShell.tab("users"),
        "there is no Users tab for a plain user",
      ).toHaveCount(0);
      expect(user.page.url(), "the address follows the fallback").toMatch(
        /#\/dashboard$/,
      );
    });

    await user.context.close();
  });

  // A run that does not exist, by its address.
  test("an address for a run that does not exist says so, and stops asking after three tries", async ({
    page,
  }) => {
    expected(
      "#/runs/1 opens the run page with 'Could not load this run' and the server's 'was not found'; three requests for it in all (at 0, 5 and 10 s of the page's clock), then none over three more refresh periods",
    );
    const runViewPage = new RunViewPage(page);

    // Every request for run 1's detail, and every answer to one, counted.
    const isRun1 = (url: string) => new URL(url).pathname === "/api/runs/1";
    let asked = 0;
    let answered = 0;
    page.on("request", (request) => {
      if (isRun1(request.url())) asked += 1;
    });
    const onAnswer = (request: { url(): string }) => {
      if (isRun1(request.url())) answered += 1;
    };
    page.on("requestfinished", onAnswer);
    page.on("requestfailed", onAnswer);

    // The page's clock is the test's, paused: its five-second refreshes run
    // only when the test moves it on, so nothing waits by the real clock (the
    // iron rule against flaky tests, 2026-12-13).
    const start = new Date("2026-01-05T09:00:00Z");
    await page.clock.install({ time: start });
    await page.clock.pauseAt(new Date(start.getTime() + 1_000));

    await test.step("open #/runs/1", async () => {
      await runViewPage.goto("1");
      await expect(
        runViewPage.subtitle,
        "the page says the run could not be loaded, not Loading…",
      ).toContainText("Could not load this run");
      await expect(
        runViewPage.status,
        "with the server's own words",
      ).toContainText("was not found");
    });

    await test.step("move the page's clock on, one refresh at a time", async () => {
      // The first try has been answered.
      await expect
        .poll(() => answered, { message: "the first try was answered" })
        .toBe(asked);
      expect(asked, "one try on opening the page").toBe(1);
      // Five-second refreshes: the page plans the next one only after the
      // last is answered, so move on one refresh at a time and wait for each
      // try and its answer, by Playwright's own events.
      for (const tries of [2, 3]) {
        await page.clock.runFor(5_000);
        await expect
          .poll(() => asked, { message: `the page asked again (try ${tries})` })
          .toBe(tries);
        await expect
          .poll(() => answered, { message: `try ${tries} was answered` })
          .toBe(tries);
      }
      // Three more refresh periods. Then one request of the test's own:
      // request events arrive in order, so once it is seen, any try the page
      // started before it has been counted.
      await page.clock.runFor(15_000);
      await Promise.all([
        page.waitForRequest((request) =>
          request.url().includes("/test-marker-after-refreshes"),
        ),
        page.evaluate(() =>
          fetch("/test-marker-after-refreshes").catch(() => undefined),
        ),
      ]);
      fact("requests for run 1", asked);
      expect(
        asked,
        "the page stops asking for a run that is not there after three tries",
      ).toBe(3);
    });
  });

  // An address that names nothing, and the skip link's "#".
  test("an address that names nothing opens the Dashboard, and the skip link's # moves nobody", async ({
    page,
  }) => {
    expected(
      "#/nothing opens the Dashboard at #/dashboard; on History, the skip link leaves History open",
    );
    const shell = new RunnerShell(page);
    const dashboardPage = new DashboardPage(page);
    const historyPage = new HistoryPage(page);

    await test.step("open #/nothing", async () => {
      await shell.goto("#/nothing");
      await expect(
        dashboardPage.root,
        "an unknown address opens the Dashboard",
      ).toBeVisible();
      expect(page.url(), "and says so in the address").toMatch(/#\/dashboard$/);
    });

    await test.step("on History, use the skip link", async () => {
      await shell.tab("history").click();
      await shell.skipLink.focus();
      await page.keyboard.press("Enter");
      await expect(
        historyPage.root,
        "the skip link's #runner-main is not an address: History stays open",
      ).toBeVisible();
    });
  });
});
