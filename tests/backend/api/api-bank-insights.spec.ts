// The types of a request context and of the playwright fixture.
import type { APIRequestContext, PlaywrightWorkerArgs } from "@playwright/test";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// A status check that says what the server answered.
import { expectStatus } from "../../../framework/helpers/apiCheck";
// The bank's helpers: customers, money, the shop and the demo people.
import {
  DEMO,
  addFunds,
  addPayee,
  buy,
  ownProduct,
  moneyAccounts,
  refundOrder,
  sendMoney,
  signIn,
  signUpCustomer,
} from "../../../framework/helpers/bank";
// A short-lived bank server with its own settings.
import { startBankServer } from "../../../framework/helpers/bankServer";
// The Insights service, and a gate a test can make slow, down or broken.
import {
  startInsightsGate,
  startInsightsServer,
  type InsightsGate,
  type InsightsServer,
} from "../../../framework/helpers/insightsServer";
// An answer checked against bank/openapi.json.
import { matchesSchema } from "../../../framework/helpers/openApiSchema";
// The bank's side of Insights (its settings and limits), and the service's.
import {
  MAX_ROWS as BANK_MAX_ROWS,
  TIMEOUT_MS,
  settings,
} from "../../../bank/insights.js";
import { MAX_ROWS as SERVICE_MAX_ROWS } from "../../../services/insights/insights.js";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// GET /api/bank/insights (bank/insights.js, md/plans/insights-service-plan.md,
// Part 2): the bank checks who is asking, reads only that customer's history,
// and asks the Insights service to count it. When the service is slow, down
// or broken, the bank still answers, with available false and the reason, and
// the rest of the bank keeps working.
//
// One bank for the whole file, pointed at the service through a gate the
// tests switch between forwarding, hanging, dropping and failing. A second
// bank would start a second PGlite (about 1 GB), so the tests run in order in
// one worker.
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

// A visitor of the test's own bank, with cookies of their own.
async function visitor(playwright: PlaywrightWorkerArgs["playwright"]) {
  return playwright.request.newContext({ baseURL: bank.baseURL });
}

// Asks for Insights; the answer must be 200 and match the contract.
async function insightsOf(api: APIRequestContext, account?: string) {
  const bankApi = new BankApi(api);
  const query = account ? `?account=${encodeURIComponent(account)}` : "";
  const response = await bankApi.insights.getInsights({ query: query });
  await expectStatus(response, 200, "the bank answers Insights");
  const body = await response.json();
  const schema = matchesSchema("BankInsightsResponse", body);
  expect(
    schema.valid,
    `the answer matches BankInsightsResponse: ${schema.errors}`,
  ).toBe(true);
  return body;
}

// One type's figure for this month.
function thisMonth(
  body: { insights: { types: { type: string; thisMonthCents: number }[] } },
  type: string,
) {
  return body.insights.types.find((t) => t.type === type)?.thisMonthCents;
}

// This month, in UTC, as the bank names it.
function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

test.describe("Insights through the bank (GET /api/bank/insights)", () => {
  // A month of real activity through the bank, figure by figure.
  test("the totals match what the customer did this month, with the move between their own accounts left out", async ({
    playwright,
  }) => {
    expected(
      "a bill, a transfer to someone else, a move Checking to Savings, a deposit, two shop orders with one refunded: Bills = the bill, Transfers = the transfer to someone else, Shop = the order kept, money in = the deposit, one own move left out, refunds = the refunded order",
    );
    // What the customer does, in cents.
    const bill = 12_050;
    const toSomeone = 7_500;
    const ownMove = 30_000;
    const deposit = 42_000;

    const api = await visitor(playwright);
    const bankApi = new BankApi(api);
    const other = await visitor(playwright);
    const admin = await visitor(playwright);
    try {
      const { checking, savings, someone } =
        await test.step("two new customers", async () => {
          await signUpCustomer(api, "Insights Customer");
          await signUpCustomer(other, "Insights Payee");
          const [checking, savings] = (await moneyAccounts(api)).accounts;
          const [someone] = (await moneyAccounts(other)).accounts;
          return { checking, savings, someone };
        });

      await test.step("move money: to Savings, to someone else, a bill and a deposit", async () => {
        const own = await sendMoney(api, {
          fromAccountId: checking.id,
          toAccountNumber: savings.number,
          amountCents: ownMove,
        });
        await expectStatus(own, 201, "the move to Savings is made");
        const out = await sendMoney(api, {
          fromAccountId: checking.id,
          toAccountNumber: someone.number,
          amountCents: toSomeone,
        });
        await expectStatus(out, 201, "the transfer to someone else is made");
        const payee = await addPayee(api, "City Power", "ACC-100234");
        const paid = await bankApi.bills.payBill({
          data: {
            fromAccountId: checking.id,
            payeeId: payee.id,
            amountCents: bill,
          },
        });
        await expectStatus(paid, 201, "the bill is paid");
        await addFunds(api, checking.id, deposit);
      });

      const { kept, refunded } =
        await test.step("two shop orders, the second refunded by an Admin", async () => {
          // Two products of the test's own, so no other test moves them.
          const keptProduct = await ownProduct(api);
          const refundedProduct = await ownProduct(api);
          const kept = (await buy(api, keptProduct.id)).order;
          const refunded = (await buy(api, refundedProduct.id)).order;
          await signIn(admin, DEMO.admin);
          const answer = await refundOrder(admin, refunded.id);
          await expectStatus(answer, 200, "the Admin refunds the second order");
          return { kept, refunded };
        });

      const body = await test.step("ask for Insights on all accounts", () =>
        insightsOf(api));
      fact("types", JSON.stringify(body.insights?.types));

      await test.step("each figure is what the customer did", () => {
        expect(body.available, "the service answered").toBe(true);
        expect(body.account, "all accounts").toBe("all");
        expect(body.month, "this month, in UTC").toBe(currentMonth());
        expect(
          body.accounts.map((a: { id: string }) => a.id),
          "the switch lists the customer's own accounts",
        ).toEqual([checking.id, savings.id]);
        expect(thisMonth(body, "bills"), "Bills is the bill").toBe(bill);
        expect(
          thisMonth(body, "transfers"),
          "Transfers is only the transfer to someone else",
        ).toBe(toSomeone);
        expect(thisMonth(body, "shop"), "Shop is the order that was kept").toBe(
          kept.totalCents,
        );
        expect(thisMonth(body, "cards"), "no card was used").toBe(0);
        expect(thisMonth(body, "coins"), "no coin was bought").toBe(0);
        expect(body.insights.spentCents, "spent = the three together").toBe(
          bill + toSomeone + kept.totalCents,
        );
        expect(
          body.insights.moneyInCents,
          "money in is the deposit: not the opening balance, not the move, not the refund",
        ).toBe(deposit);
        expect(body.insights.refundsCents, "the refunded order").toBe(
          refunded.totalCents,
        );
        expect(
          body.insights.ownTransfersLeftOut,
          "the move to Savings was left out",
        ).toBe(1);
        expect(
          body.insights.topPayees.map((p: { name: string }) => p.name).sort(),
          "the payees: the bill's payee, the other customer's account and the shop",
        ).toEqual(
          ["City Power", "Sandbox Bank gear shop", someone.number].sort(),
        );
      });
    } finally {
      await Promise.all([api.dispose(), other.dispose(), admin.dispose()]);
    }
  });

  // The same move, seen from all accounts and from each one alone.
  test("one account at a time: the same move is spending from Checking and money in to Savings", async ({
    playwright,
  }) => {
    expected(
      "a move Checking to Savings: all accounts leave it out; Checking alone counts it as Transfers; Savings alone counts it as money in",
    );
    const ownMove = 25_000;
    const api = await visitor(playwright);
    try {
      await signUpCustomer(api, "Insights One Account");
      const [checking, savings] = (await moneyAccounts(api)).accounts;
      const moved = await sendMoney(api, {
        fromAccountId: checking.id,
        toAccountNumber: savings.number,
        amountCents: ownMove,
      });
      await expectStatus(moved, 201, "the move is made");

      await test.step("all accounts", async () => {
        const body = await insightsOf(api, "all");
        expect(thisMonth(body, "transfers"), "not spending").toBe(0);
        expect(body.insights.moneyInCents, "not money in").toBe(0);
      });
      await test.step("Checking alone", async () => {
        const body = await insightsOf(api, checking.id);
        expect(body.account, "the account asked for").toBe(checking.id);
        expect(thisMonth(body, "transfers"), "it left Checking").toBe(ownMove);
        expect(body.insights.moneyInCents, "nothing came into Checking").toBe(
          0,
        );
      });
      await test.step("Savings alone", async () => {
        const body = await insightsOf(api, savings.id);
        expect(thisMonth(body, "transfers"), "nothing left Savings").toBe(0);
        expect(body.insights.moneyInCents, "it came into Savings").toBe(
          ownMove,
        );
      });
    } finally {
      await api.dispose();
    }
  });

  // Each person sees only their own numbers.
  test("only your own accounts: someone else's is 404, signed out is 401, a value too long is 400", async ({
    playwright,
  }) => {
    expected(
      "another customer's account id: 404 ACCOUNT_NOT_FOUND; a made-up id: 404; no sign-in: 401 NOT_SIGNED_IN; an account value of 65 characters: 400",
    );
    const api = await visitor(playwright);
    const other = await visitor(playwright);
    const nobody = await visitor(playwright);
    try {
      await signUpCustomer(api, "Insights Owner");
      await signUpCustomer(other, "Insights Other");
      const [theirs] = (await moneyAccounts(other)).accounts;
      const cases: [string, APIRequestContext, string, number, string][] = [
        [
          "another customer's account",
          api,
          theirs.id,
          404,
          "ACCOUNT_NOT_FOUND",
        ],
        [
          "a made-up account id",
          api,
          "00000000-0000-4000-8000-000000000000",
          404,
          "ACCOUNT_NOT_FOUND",
        ],
        ["signed out", nobody, "all", 401, "NOT_SIGNED_IN"],
        [
          "an account value too long",
          api,
          "x".repeat(65),
          400,
          "VALIDATION_FAILED",
        ],
      ];
      for (const [what, who, account, status, code] of cases) {
        await test.step(what, async () => {
          const response = await new BankApi(who).insights.getInsights({
            query: `?account=${encodeURIComponent(account)}`,
          });
          await expectStatus(response, status, `${what} is refused`);
          const body = await response.json();
          expect(body.code, "a stable code").toBe(code);
          expect(body.insights, "no statistics in a refusal").toBeUndefined();
        });
      }
    } finally {
      await Promise.all([api.dispose(), other.dispose(), nobody.dispose()]);
    }
  });

  // The read-only demo customer can read Insights too.
  test("a demo customer reads their own Insights", async ({ playwright }) => {
    expected(
      "Maya, the read-only demo customer: 200, available, her two accounts listed",
    );
    const api = await visitor(playwright);
    try {
      await signIn(api, DEMO.customer);
      const body = await insightsOf(api);
      expect(body.available, "the service answered").toBe(true);
      expect(body.accounts.length, "her two accounts").toBe(2);
    } finally {
      await api.dispose();
    }
  });

  // A service that never answers costs the customer 2 seconds, not the bank.
  test("a slow service: the bank waits 2 seconds, then says so, and the rest of the bank works", async ({
    playwright,
  }) => {
    expected(
      "the service never answers: 200 available false, TIMED_OUT with its message, after about 2 seconds (never much longer); accounts and the ready check still 200",
    );
    const api = await visitor(playwright);
    const bankApi = new BankApi(api);
    try {
      await signUpCustomer(api, "Insights Slow");
      gate.setMode("hang");
      const started = Date.now();
      const body = await insightsOf(api);
      const waited = Date.now() - started;
      fact("waited", `${waited} ms`);
      expect(body.available, "no statistics").toBe(false);
      expect(body.reason, "the reason").toBe("TIMED_OUT");
      expect(body.message, "words for the page").toContain(
        "Try again in a minute",
      );
      expect(body.insights, "no statistics").toBeUndefined();
      expect(body.accounts.length, "the switch still lists the accounts").toBe(
        2,
      );
      expect(
        waited,
        "it waited for the service's limit",
      ).toBeGreaterThanOrEqual(TIMEOUT_MS - 100);
      expect(waited, "and not much longer").toBeLessThan(TIMEOUT_MS + 3_000);

      await expectStatus(
        await bankApi.accounts.listMoneyAccounts(),
        200,
        "the accounts still answer",
      );
      await expectStatus(
        await bankApi.health.getBankReady(),
        200,
        "the bank is still ready",
      );
    } finally {
      await api.dispose();
    }
  });

  // Down and broken are told apart, and Insights comes back by itself.
  test("a service that is down or broken: the bank says which, at once", async ({
    playwright,
  }) => {
    expected(
      "connection dropped: available false, UNREACHABLE, in under 2 seconds; the service answers 500: SERVICE_ERROR; back to normal: available true",
    );
    const api = await visitor(playwright);
    try {
      await signUpCustomer(api, "Insights Down");
      await test.step("the connection is dropped", async () => {
        gate.setMode("drop");
        const started = Date.now();
        const body = await insightsOf(api);
        fact("waited", `${Date.now() - started} ms`);
        expect(body.reason, "the service can't be reached").toBe("UNREACHABLE");
        expect(
          Date.now() - started,
          "no waiting for the time limit",
        ).toBeLessThan(TIMEOUT_MS);
      });
      await test.step("the service answers 500", async () => {
        gate.setMode("fail");
        const body = await insightsOf(api);
        expect(body.reason, "the service had a problem").toBe("SERVICE_ERROR");
      });
      await test.step("the service is back", async () => {
        gate.setMode("forward");
        const body = await insightsOf(api);
        expect(body.available, "the statistics are back").toBe(true);
      });
    } finally {
      await api.dispose();
    }
  });

  // The bank's settings and limits, without a server.
  test("set up only with both an address and a secret, and the bank sends no more rows than the service takes", () => {
    expected(
      "no settings, or only one: not set up; both: the address without its trailing slashes; the bank's most rows = the service's",
    );
    expect(settings({}), "nothing set").toBeNull();
    expect(
      settings({ INSIGHTS_URL: "http://127.0.0.1:4175" }),
      "no secret",
    ).toBeNull();
    expect(
      settings({ INSIGHTS_SECRET: "a-secret-of-some-length" }),
      "no address",
    ).toBeNull();
    expect(
      settings({
        INSIGHTS_URL: " http://127.0.0.1:4175// ",
        INSIGHTS_SECRET: "s",
      }),
      "both set",
    ).toEqual({ url: "http://127.0.0.1:4175", secret: "s" });
    expect(
      BANK_MAX_ROWS,
      "the bank checks the same limit the service enforces",
    ).toBe(SERVICE_MAX_ROWS);
  });
});
