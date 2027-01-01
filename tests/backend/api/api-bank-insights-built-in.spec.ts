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
  moneyAccounts,
  signUpCustomer,
  uniqueRunKey,
} from "../../../framework/helpers/bank";
// Arms a planted fault for one run key.
import { armFlags } from "../../../framework/helpers/flags";
// A short-lived bank server with its own settings.
import { startBankServer } from "../../../framework/helpers/bankServer";
// The Insights service, and a gate that can make it look asleep.
import {
  startInsightsGate,
  startInsightsServer,
  type InsightsGate,
  type InsightsServer,
} from "../../../framework/helpers/insightsServer";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// The API side of react-bank-insights-built-in.spec.ts: one type of test per file.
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
  // The practice bugs live in the counting file, so they have to work here too.
  test("a planted fault still follows its run key when the bank counts", async ({
    playwright,
  }) => {
    expected(
      "a new customer who did nothing else, insightsOpeningCounted armed for one run key: with the key, money in is the opening balance; without it, 0",
    );
    const api = await playwright.request.newContext({ baseURL: bank.baseURL });
    const bankApi = new BankApi(api);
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
          const response = await bankApi.insights.getInsights({ query: query });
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
