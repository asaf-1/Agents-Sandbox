// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// A status check that says what the server answered.
import { expectStatus } from "../../../framework/helpers/apiCheck";
// The bank's helpers: customers, money, a run key no other test (or other copy
// of this one) has, and money as pages print it.
import {
  addPayee,
  moneyAccounts,
  sendMoney,
  signUpCustomer,
  uniqueRunKey,
  usd,
} from "../../../framework/helpers/bank";
// Arms a planted fault for one run key.
import { armFlags } from "../../../framework/helpers/flags";
// A short-lived bank server with its own settings.
import { startBankServer } from "../../../framework/helpers/bankServer";
// What the browser must never show: errors, failed requests.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The Insights service, and a gate that can make it look asleep.
import {
  startInsightsGate,
  startInsightsServer,
  type InsightsGate,
  type InsightsServer,
} from "../../../framework/helpers/insightsServer";
// The Insights page.
import { InsightsPage } from "../../../framework/pom/InsightsPage";

// Insights as it runs on Render (INSIGHTS_BUILT_IN, bank/insights.js): the bank
// counts by itself, with the service's own file, because a free service there
// falls asleep and the page said "Insights isn't available right now" (Asaf,
// 2026-12-27: the numbers have to be there at once).
//
// One bank for the file, set up as on Render: the setting on, and the service's
// address and secret still filled in. Behind that address the service never
// answers, like one that sleeps, so any number on the page is the bank's own.
test.describe.configure({ mode: "default" });

let service: InsightsServer;
let gate: InsightsGate;
let bank: { baseURL: string; stop: () => Promise<void> };
test.beforeAll(async () => {
  service = await startInsightsServer();
  gate = await startInsightsGate(service.baseURL);
  gate.setMode("hang");
  bank = await startBankServer({
    INSIGHTS_BUILT_IN: "true",
    INSIGHTS_URL: gate.baseURL,
    INSIGHTS_SECRET: service.secret,
  });
});
test.afterAll(async () => {
  await bank?.stop();
  await gate?.stop();
  await service?.stop();
});

test.describe("Insights counted by the bank itself", () => {
  // What a visitor of the live bank sees after a quiet hour.
  test("the page shows the month's numbers although the Insights service is asleep", async ({
    browser,
  }) => {
    expected(
      "a bill paid and a move to Savings, the service never answering: the page shows the bill as Bills and as the total, leaves the move out, and counts it as Transfers from Checking alone; 'Insights isn't available right now' never shows; no browser errors",
    );
    const bill = 12_050;
    const move = 25_000;
    const context = await browser.newContext({ baseURL: bank.baseURL });
    const page = await context.newPage();
    const insights = new InsightsPage(page);
    const problems = watchBrowser(page, bank.baseURL);
    try {
      const checking =
        await test.step("a new customer pays a bill and moves money to Savings", async () => {
          await signUpCustomer(page.request, "Insights Built In");
          const [checking, savings] = (await moneyAccounts(page.request))
            .accounts;
          const payee = await addPayee(page.request, "City Power", "ACC-1002");
          await expectStatus(
            await page.request.post("/api/bank/bill-payments", {
              data: {
                fromAccountId: checking.id,
                payeeId: payee.id,
                amountCents: bill,
              },
            }),
            201,
            "the bill is paid",
          );
          await expectStatus(
            await sendMoney(page.request, {
              fromAccountId: checking.id,
              toAccountNumber: savings.number,
              amountCents: move,
            }),
            201,
            "the move to Savings is made",
          );
          return checking;
        });

      await test.step("open Insights: the numbers, and no red note", async () => {
        const started = Date.now();
        await insights.goto();
        await insights.waitForNumbers("all");
        fact("numbers on the page after", `${Date.now() - started} ms`);
        await expect(insights.typeAmount("bills"), "Bills").toHaveText(
          usd(bill),
        );
        await expect(insights.total, "the total is the bill").toHaveText(
          usd(bill),
        );
        await expect(insights.foot, "the move is left out").toContainText(
          "1 move between your own accounts left out",
        );
        await expect(
          insights.unavailable,
          "never 'Insights isn't available right now'",
        ).toHaveCount(0);
      });

      await test.step("Checking alone: the move left it", async () => {
        await insights.pickAccount(checking.id);
        await expect(insights.typeAmount("transfers"), "Transfers").toHaveText(
          usd(move),
        );
        await expect(insights.unavailable, "still no note").toHaveCount(0);
      });

      expect(
        problems.problems(),
        "no errors or failed requests in the browser",
      ).toEqual([]);
    } finally {
      await context.close();
    }
  });

  // The practice bugs live in the counting file, so they have to work here too.
  test("a planted fault still follows its run key when the bank counts", async ({
    playwright,
  }) => {
    expected(
      "a new customer who did nothing else, insightsOpeningCounted armed for one run key: with the key, money in is the opening balance; without it, 0",
    );
    const api = await playwright.request.newContext({ baseURL: bank.baseURL });
    try {
      const runKey = uniqueRunKey("insights-built-in");
      await armFlags(api, runKey, { insightsOpeningCounted: true });
      await signUpCustomer(api, "Insights Built In Fault");
      const { totalCents } = await moneyAccounts(api);
      fact("opening balance", totalCents);
      for (const [what, query, moneyIn] of [
        [
          "with the run key",
          `?runKey=${encodeURIComponent(runKey)}`,
          totalCents,
        ],
        ["without it", "", 0],
      ] as const) {
        await test.step(what, async () => {
          const response = await api.get(`/api/bank/insights${query}`);
          await expectStatus(response, 200, "the bank answers Insights");
          const body = await response.json();
          expect(body.available, `counted: ${body.reason}`).toBe(true);
          expect(body.insights.moneyInCents, `money in ${what}`).toBe(moneyIn);
        });
      }
    } finally {
      await api.dispose();
    }
  });
});
