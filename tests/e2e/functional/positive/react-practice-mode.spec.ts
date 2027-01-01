// The type of a browser page.
import { type Page } from "@playwright/test";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { OrdersPage } from "../../../../framework/pom/back-office/OrdersPage";
import { PracticePage } from "../../../../framework/pom/practice/PracticePage";
import { PracticeProgressPage } from "../../../../framework/pom/practice/PracticeProgressPage";
import { PracticeSwitch } from "../../../../framework/pom/shell/PracticeSwitch";

// The practice switch in the top bar, the Practice guide at /app/practice, and
// the faults themselves on Your progress at /app/practice/progress.
//
// Toggling reloads the page on purpose: most of these bugs change what the
// server answers, and the pages hold cached answers from before the switch.

// Clicking reloads the page, so waiting on a load state races the reload --
// it can resolve against the load that already happened. Waiting for the
// switch itself to report the new state is the thing actually being waited on.
async function toggle(page: Page) {
  const practiceSwitch = new PracticeSwitch(page);
  // Which way the switch is now.
  const before =
    (await practiceSwitch.switchButton.getAttribute("aria-checked")) === "true";
  fact("practice", before ? "on -> off" : "off -> on");
  // Click it, and wait until it reports the other way.
  await practiceSwitch.switchButton.click();
  await expect(practiceSwitch.switchButton).toHaveAttribute(
    "aria-checked",
    String(!before),
  );
}

test.describe("Practice mode (/app/practice)", () => {
  // The switch is in the top bar of every page, and starts off.
  test("the switch is in the top bar, off, on every page", async ({ page }) => {
    expected("the switch reads off on /app, /app/markets and /app/bank");
    const practiceSwitch = new PracticeSwitch(page);
    for (const path of ["/app", "/app/markets", "/app/bank"]) {
      await page.goto(path);
      await expect(practiceSwitch.switchButton).toHaveAttribute(
        "aria-checked",
        "false",
      );
    }
  });

  // Your progress lists the planted bugs, each with its verdict and, opened,
  // where to look.
  test("the page lists every planted bug with where to look", async ({
    page,
  }) => {
    expected(
      "heading 'Your progress'; bankNegativeTransfer REPORT, opened: /app/bank/transfer; ordersRefreshLabel HEAL; more than 20 lines",
    );
    const appShell = new AppShell(page);
    const practiceProgressPage = new PracticeProgressPage(page);
    await practiceProgressPage.goto();
    await expect(appShell.heading).toHaveText("Your progress");

    const lines = practiceProgressPage.rows;
    // Each bug is a line with a verdict; opened, a place and a hint.
    await expect(
      practiceProgressPage.bug("bankNegativeTransfer"),
    ).toBeVisible();
    await expect(
      practiceProgressPage.bugVerdict("bankNegativeTransfer"),
    ).toHaveText("REPORT");
    await practiceProgressPage.bugOpenButton("bankNegativeTransfer").click();
    await expect(
      practiceProgressPage.bugDetails("bankNegativeTransfer"),
    ).toContainText("/app/bank/transfer");

    // The one HEAL case is marked differently, because the right answer there
    // is to fix the test, not the site.
    await expect(
      practiceProgressPage.bugVerdict("ordersRefreshLabel"),
    ).toHaveText("HEAL");
    expect(await lines.count()).toBeGreaterThan(20);
  });

  // A bug's answer is hidden until its button is pressed, and hides again.
  test("an answer stays hidden until you ask for it", async ({ page }) => {
    expected(
      "the bankTransferRace answer hidden; its line opened, shown with 'Check-then-act' after a click; hidden after another",
    );
    const practiceProgressPage = new PracticeProgressPage(page);
    await practiceProgressPage.goto();
    const answer = practiceProgressPage.bugAnswer("bankTransferRace");
    await expect(answer).toHaveCount(0);

    // Open its line, then show it.
    await practiceProgressPage.bugOpenButton("bankTransferRace").click();
    await practiceProgressPage.bugRevealButton("bankTransferRace").click();
    await expect(answer).toBeVisible();
    await expect(answer).toContainText("Check-then-act");

    // Hide it again.
    await practiceProgressPage.bugRevealButton("bankTransferRace").click();
    await expect(answer).toHaveCount(0);
  });

  // On, a planted fault is live (Orders' button reads Reload); off, it is clean again.
  test("turning it on makes the site buggy, and off makes it clean", async ({
    page,
  }) => {
    expected(
      "'Practice mode is off', then on; Orders refresh reads Reload; after switching off, Refresh",
    );
    const ordersPage = new OrdersPage(page);
    const practiceProgressPage = new PracticeProgressPage(page);
    const practiceSwitch = new PracticeSwitch(page);
    await practiceProgressPage.goto();
    await expect(practiceProgressPage.state).toContainText(
      "Practice mode is off",
    );

    // Switch it on.
    await toggle(page);
    await expect(practiceSwitch.switchButton).toHaveAttribute(
      "aria-checked",
      "true",
    );
    await expect(practiceProgressPage.state).toContainText(
      "Practice mode is on",
    );

    // A planted fault is live now: the Orders refresh button reads "Reload".
    await page.goto("/app/orders");
    await expect(ordersPage.refreshButton).toHaveText("Reload");

    // Switch it off: clean again.
    await toggle(page);
    await expect(ordersPage.refreshButton).toHaveText("Refresh");
  });

  // Once on, the switch stays on across pages, with no runKey in any URL.
  test("the mode follows you from page to page", async ({ page }) => {
    expected(
      "the switch reads on at /app/markets, /app/bank and /app/orders, none with runKey in the URL",
    );
    const practicePage = new PracticePage(page);
    const practiceSwitch = new PracticeSwitch(page);
    await practicePage.goto();
    await toggle(page);

    // No run key in any URL: the cookie carries it.
    for (const path of ["/app/markets", "/app/bank", "/app/orders"]) {
      await page.goto(path);
      await expect(practiceSwitch.switchButton).toHaveAttribute(
        "aria-checked",
        "true",
      );
      expect(page.url()).not.toContain("runKey");
    }
  });

  // Practice mode in one browser doesn't reach a second browser.
  test("another visitor still sees the clean site", async ({
    page,
    browser,
  }) => {
    expected(
      "this browser's Orders reads Reload; a second browser's reads Refresh with the switch off",
    );
    const ordersPage = new OrdersPage(page);
    const practicePage = new PracticePage(page);
    // Switch on in this browser.
    await practicePage.goto();
    await toggle(page);
    await page.goto("/app/orders");
    await expect(ordersPage.refreshButton).toHaveText("Reload");

    // A second browser, with its own cookies.
    const other = await browser.newContext();
    const theirPage = await other.newPage();
    const theirOrdersPage = new OrdersPage(theirPage);
    const theirPracticeSwitch = new PracticeSwitch(theirPage);
    await theirPage.goto("/app/orders");
    await expect(theirOrdersPage.refreshButton).toHaveText("Refresh");
    await expect(theirPracticeSwitch.switchButton).toHaveAttribute(
      "aria-checked",
      "false",
    );
    await other.close();
  });

  // The sidebar's Practice link opens the page.
  test("the page is reachable from the sidebar", async ({ page }) => {
    expected("the Practice link opens 'Practice guide'");
    const appShell = new AppShell(page);
    await page.goto("/app");
    await appShell.practiceLink.click();
    // Renamed from "What to look for" at Asaf's word (2026-11-16).
    await expect(appShell.heading).toHaveText("Practice guide");
  });
});
