// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank's helpers: customers, money, the shop, and money as pages print it.
import { usd } from "../../../../framework/helpers/bank";
// A short-lived bank server with its own settings.
import { startBankServer } from "../../../../framework/helpers/bankServer";
// The Insights service, and a gate a test can make slow, down or broken.
import {
  startInsightsGate,
  startInsightsServer,
  type InsightsGate,
  type InsightsServer,
} from "../../../../framework/helpers/insightsServer";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { BankPage } from "../../../../framework/pom/money/BankPage";
// Shared with the other tests that do the same.
import { insightsCustomer } from "../../../../framework/helpers/insightsCustomer";

// The refusals of react-bank-insights.spec.ts: one type of test per file.

// The Insights page (/app/insights, md/plans/insights-service-plan.md, Part
// 3), with the customer's history set up through the API and every check made
// on the page: the figures and how they add up, the account dropdown, the
// names that open their pages, what the page says when the service can't
// answer, and axe. The UI-only journey is react-bank-insights-flow.spec.ts.
//
// One bank for the file, pointed at the service through a gate the tests
// switch (each bank starts its own PGlite, about 1 GB), and a browser whose
// address is that bank.
test.describe.configure({ mode: "default" });

let service: InsightsServer;
let gate: InsightsGate;
let bank: { baseURL: string; stop: () => Promise<void> };
test.beforeAll(async () => {
  service = await startInsightsServer();
  gate = await startInsightsGate(service.baseURL);
  bank = await startBankServer({
    INSIGHTS_URL: gate.baseURL,
    INSIGHTS_SECRET: service.secret,
  });
});
test.afterAll(async () => {
  await bank?.stop();
  await gate?.stop();
  await service?.stop();
});
// Every test starts with the service working.
test.beforeEach(() => gate.setMode("forward"));

test.describe("Insights page (/app/insights)", () => {
  // The fallback, as the customer sees it.
  test("when the service can't answer, the page says why, Try again brings the numbers back, and the rest of the bank works", async ({
    browser,
  }) => {
    expected(
      "service down: 'Insights isn't available right now' with the reason, the dropdown and the note still there, no cards; service back and Try again: the numbers; the sidebar's Bank opens the accounts meanwhile",
    );
    const { context, page, insights } = await insightsCustomer(
      browser,
      bank.baseURL,
      "Insights Down",
    );
    const appShell = new AppShell(page);
    const bankPage = new BankPage(page);
    try {
      await test.step("the service is down", async () => {
        gate.setMode("drop");
        await insights.goto();
        await expect(insights.unavailable, "the page says it").toContainText(
          "Insights isn't available right now.",
        );
        await expect(insights.reason, "and why").toHaveText(
          "Insights can't be reached right now. Try again in a minute.",
        );
        await expect(
          insights.account,
          "the dropdown is still there",
        ).toBeVisible();
        await expect(insights.how, "and the note").toBeVisible();
        await expect(insights.cards, "no numbers").toHaveCount(0);
      });
      await test.step("the rest of the bank works meanwhile", async () => {
        await appShell.bankLink.click();
        await expect(bankPage.total, "the accounts open").toBeVisible();
        // Back on Insights, the page shows its last answer at once and asks
        // again in the background. That fresh answer has to arrive while the
        // service is still down; the service coming back before it would
        // turn the page to numbers and leave no Try again to press (seen
        // 2 runs in 3, 2026-12-07).
        const askedAgain = page.waitForResponse((answer) =>
          answer.url().includes("/api/bank/insights"),
        );
        await page.goBack();
        await askedAgain;
        await expect(insights.unavailable, "still unavailable").toBeVisible();
        await expect(insights.retry, "Try again is ready").toBeEnabled();
      });
      await test.step("the service is back: Try again", async () => {
        gate.setMode("forward");
        await insights.retry.click();
        await insights.waitForNumbers("all");
        await expect(insights.unavailable, "the note is gone").toHaveCount(0);
        await expect(insights.total, "the numbers are back").toHaveText(usd(0));
      });
    } finally {
      await context.close();
    }
  });
});
