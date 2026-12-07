// The type of a request context, for the calls below.
import type { APIRequestContext } from "@playwright/test";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// A status check that says what the server answered.
import { expectStatus } from "../../../framework/helpers/apiCheck";
// The Insights service on a port of its own, and a start that must fail.
import {
  insightsStartRefusal,
  startInsightsServer,
  type InsightsServer,
} from "../../../framework/helpers/insightsServer";

// The Insights service on its own (services/insights,
// md/plans/insights-service-plan.md, Part 1): only the bank calls it, with a
// shared secret, sending one customer's history rows; it answers with the
// month's spending by type, the month before, money in against money out, and
// the top payees. These tests talk to it directly, the way the bank will.
// Every expected number is the sum of the amounts the test itself sent.

// Each worker starts one service for this file, with its own random secret.
let service: InsightsServer;
test.beforeAll(async () => {
  service = await startInsightsServer();
});
test.afterAll(async () => {
  await service?.stop();
});

// --- The rows a test sends ------------------------------------------------------

// A history row as the bank sends it.
type Row = {
  accountId: string;
  kind: string;
  amountCents: number;
  createdAt: string;
  transferId: string | null;
  counterparty: string;
  description: string;
};

// The customer's two accounts.
const CHECKING = "acct-checking";
const SAVINGS = "acct-savings";

// Money that left an account: stored negative, as the bank stores it.
function paid(
  kind: string,
  cents: number,
  createdAt: string,
  extra: Partial<Row> = {},
): Row {
  return {
    accountId: CHECKING,
    kind,
    amountCents: -cents,
    createdAt,
    transferId: null,
    counterparty: "",
    description: "",
    ...extra,
  };
}

// Money that came in: stored positive.
function received(
  kind: string,
  cents: number,
  createdAt: string,
  extra: Partial<Row> = {},
): Row {
  return { ...paid(kind, cents, createdAt, extra), amountCents: cents };
}

// A bill to a named payee, as bank/bills.js writes it.
function bill(cents: number, payee: string, createdAt: string): Row {
  return paid("bill_payment", cents, createdAt, {
    counterparty: `REF-${payee.length}`,
    description: `Bill payment to ${payee}`,
  });
}

// A card purchase at a merchant, as bank/cards.js writes it.
function card(cents: number, merchant: string, createdAt: string): Row {
  return paid("card_purchase", cents, createdAt, {
    counterparty: merchant,
    description: `Card purchase at ${merchant}`,
  });
}

// The sum of some amounts.
function sum(amounts: number[]): number {
  return amounts.reduce((total, cents) => total + cents, 0);
}

// Asks the service, with the secret unless the test says otherwise.
async function ask(
  api: APIRequestContext,
  body: unknown,
  headers: Record<string, string> = {
    authorization: `Bearer ${service.secret}`,
  },
) {
  return api.post(`${service.baseURL}/v1/insights`, {
    data: body,
    headers,
  });
}

// One type's line from an answer.
function typeLine(body: { types: { type: string }[] }, type: string) {
  const line = body.types.find((t) => t.type === type);
  expect(line, `the answer has a ${type} line`).toBeTruthy();
  return line as {
    type: string;
    thisMonthCents: number;
    lastMonthCents: number;
    changeCents: number;
  };
}

test.describe("Insights service (services/insights)", () => {
  // The one address anyone may call: it says the service is up, and nothing
  // else.
  test("the health check answers without the secret, and the answer is never cached", async ({
    request,
  }) => {
    expected(
      "GET /health/live: 200 {status: live}, no secret needed, no-store and nosniff",
    );
    const response = await request.get(`${service.baseURL}/health/live`);
    await expectStatus(response, 200, "the health check needs no secret");
    expect(await response.json(), "it says it is live").toEqual({
      status: "live",
    });
    expect(response.headers()["cache-control"], "never cached").toBe(
      "no-store",
    );
    expect(
      response.headers()["x-content-type-options"],
      "never sniffed as something else",
    ).toBe("nosniff");
  });

  // The main answer: every figure is the sum of the rows this test sent.
  test("spending by type, this month against last month, and money in against money out", async ({
    request,
  }) => {
    expected(
      "each type = the sum of its payments this month and last month, change = the difference; money in = deposits, incoming transfers, loans and coin sales; rows outside the two months and the opening balance are left out",
    );
    // March 2026 against February. Each list is what the test paid that month.
    const march = {
      bills: [12_000, 4_500],
      cards: [3_500, 1_500],
      shop: [20_000],
      coins: [8_000],
      transfers: [5_000],
    };
    const february = { bills: [10_000], cards: [2_000], transfers: [7_000] };
    const moneyIn = {
      deposit: 100_000,
      transfer_in: 2_500,
      loan: 50_000,
      sale: 4_000,
    };

    const rows: Row[] = [
      // March, including its very first instant.
      bill(march.bills[0], "Power Co", "2026-03-01T00:00:00.000Z"),
      bill(march.bills[1], "Water Co", "2026-03-15T09:00:00.000Z"),
      card(march.cards[0], "Coffee Corner", "2026-03-03T08:00:00.000Z"),
      card(march.cards[1], "Coffee Corner", "2026-03-04T08:00:00.000Z"),
      paid("shop_purchase", march.shop[0], "2026-03-05T10:00:00.000Z", {
        counterparty: "Sandbox Bank gear shop",
        description: "Shop order 1001",
      }),
      paid("crypto_buy", march.coins[0], "2026-03-06T10:00:00.000Z", {
        counterparty: "BTC",
        description: "Bought BTC",
      }),
      // A transfer to someone else: only its "out" side is the customer's.
      paid("transfer_out", march.transfers[0], "2026-03-07T10:00:00.000Z", {
        transferId: "t-to-someone",
        counterparty: "PB-9000-0001",
      }),
      received("deposit", moneyIn.deposit, "2026-03-08T10:00:00.000Z"),
      received("transfer_in", moneyIn.transfer_in, "2026-03-09T10:00:00.000Z", {
        transferId: "t-from-someone",
        counterparty: "PB-9000-0002",
      }),
      received("loan_disbursement", moneyIn.loan, "2026-03-10T10:00:00.000Z"),
      received("crypto_sell", moneyIn.sale, "2026-03-11T10:00:00.000Z", {
        counterparty: "ETH",
      }),
      // The opening balance: where the account started, not this month's money.
      received("opening", 10_000_000, "2026-03-01T00:00:01.000Z"),
      // February, including its very last instant.
      bill(february.bills[0], "Power Co", "2026-02-28T23:59:59.999Z"),
      card(february.cards[0], "Coffee Corner", "2026-02-10T08:00:00.000Z"),
      paid("transfer_out", february.transfers[0], "2026-02-11T08:00:00.000Z", {
        transferId: "t-feb",
      }),
      // Outside both months: the first instant of April, the last of January.
      bill(99_000, "Power Co", "2026-04-01T00:00:00.000Z"),
      bill(88_000, "Power Co", "2026-01-31T23:59:59.999Z"),
    ];
    fact("rows sent", rows.length);

    const body = await test.step("ask for March 2026", async () => {
      const response = await ask(request, {
        month: "2026-03",
        transactions: rows,
      });
      await expectStatus(response, 200, "the service answers the bank");
      return response.json();
    });
    fact("answer", JSON.stringify(body.types));

    await test.step("each type is the sum of its own payments, both months", () => {
      expect(body.month, "this month").toBe("2026-03");
      expect(body.lastMonth, "the month before").toBe("2026-02");
      const lastMonth: Record<string, number[]> = february;
      for (const [type, amounts] of Object.entries(march)) {
        const line = typeLine(body, type);
        const before = sum(lastMonth[type] ?? []);
        expect(
          line.thisMonthCents,
          `${type}: March is the sum of its payments`,
        ).toBe(sum(amounts));
        expect(
          line.lastMonthCents,
          `${type}: February is the sum of its payments`,
        ).toBe(before);
        expect(
          line.changeCents,
          `${type}: the change is March less February`,
        ).toBe(sum(amounts) - before);
      }
    });

    await test.step("the totals add up, and money in leaves out the opening balance", () => {
      const spent = sum(Object.values(march).flat());
      expect(body.spentCents, "spent this month = every type together").toBe(
        spent,
      );
      expect(body.moneyOutCents, "money out = what was spent").toBe(spent);
      expect(body.lastMonthSpentCents, "spent last month").toBe(
        sum(Object.values(february).flat()),
      );
      expect(
        body.moneyInCents,
        "money in = the deposit, the transfer from someone, the loan and the coin sale; never the opening balance",
      ).toBe(sum(Object.values(moneyIn)));
    });
  });

  // A move between the customer's own accounts is neither spending nor income.
  test("a move between your own accounts is left out, a transfer to someone else is spending", async ({
    request,
  }) => {
    expected(
      "both sides sent: the own move is left out (Transfers counts only the transfer to someone else, money in has nothing from it, ownTransfersLeftOut 1); only Checking sent: the same move is Transfers spending",
    );
    const own = 30_000;
    const toSomeone = 6_000;
    const at = "2026-03-12T10:00:00.000Z";
    const checkingRows: Row[] = [
      paid("transfer_out", own, at, {
        transferId: "t-own",
        counterparty: "PB-1",
      }),
      paid("transfer_out", toSomeone, at, {
        transferId: "t-other",
        counterparty: "PB-9",
      }),
    ];
    const savingsRows: Row[] = [
      received("transfer_in", own, at, {
        accountId: SAVINGS,
        transferId: "t-own",
        counterparty: "PB-0",
      }),
    ];

    await test.step("both accounts: the move between them is not spending", async () => {
      const response = await ask(request, {
        month: "2026-03",
        transactions: [...checkingRows, ...savingsRows],
      });
      await expectStatus(response, 200, "the service answers");
      const body = await response.json();
      expect(
        typeLine(body, "transfers").thisMonthCents,
        "Transfers counts only the transfer to someone else",
      ).toBe(toSomeone);
      expect(
        body.moneyInCents,
        "the move's incoming side is not money in",
      ).toBe(0);
      expect(body.ownTransfersLeftOut, "one move was left out").toBe(1);
    });

    await test.step("Checking alone: the same move left that account, so it counts", async () => {
      const response = await ask(request, {
        month: "2026-03",
        transactions: checkingRows,
      });
      await expectStatus(response, 200, "the service answers");
      const body = await response.json();
      expect(
        typeLine(body, "transfers").thisMonthCents,
        "with one account shown, both transfers left it",
      ).toBe(own + toSomeone);
      expect(body.ownTransfersLeftOut, "nothing to leave out").toBe(0);
    });
  });

  // A refund takes money off Shop; it is never income.
  test("a shop refund lowers Shop and is not money in, and Shop never goes below zero", async ({
    request,
  }) => {
    expected(
      "purchase less refund = Shop, refundsCents = the refund, money in 0; a refund bigger than this month's purchases leaves Shop at 0",
    );
    const purchase = 20_000;
    const refund = 5_000;
    const shop = { counterparty: "Sandbox Bank gear shop" };

    await test.step("a purchase and a smaller refund in the same month", async () => {
      const response = await ask(request, {
        month: "2026-03",
        transactions: [
          paid("shop_purchase", purchase, "2026-03-02T10:00:00.000Z", shop),
          received("shop_refund", refund, "2026-03-03T10:00:00.000Z", shop),
        ],
      });
      await expectStatus(response, 200, "the service answers");
      const body = await response.json();
      expect(
        typeLine(body, "shop").thisMonthCents,
        "Shop is the purchase less the refund",
      ).toBe(purchase - refund);
      expect(body.refundsCents, "the refund is listed").toBe(refund);
      expect(body.moneyInCents, "a refund is not money in").toBe(0);
      expect(
        body.topPayees[0],
        "the shop's line is net of the refund",
      ).toMatchObject({
        name: shop.counterparty,
        type: "shop",
        spentCents: purchase - refund,
        payments: 1,
      });
    });

    await test.step("a refund for last month's order, with nothing bought this month", async () => {
      const response = await ask(request, {
        month: "2026-03",
        transactions: [
          paid("shop_purchase", purchase, "2026-02-20T10:00:00.000Z", shop),
          received("shop_refund", purchase, "2026-03-03T10:00:00.000Z", shop),
        ],
      });
      await expectStatus(response, 200, "the service answers");
      const body = await response.json();
      const line = typeLine(body, "shop");
      expect(line.thisMonthCents, "Shop stops at zero").toBe(0);
      expect(line.lastMonthCents, "last month still shows the purchase").toBe(
        purchase,
      );
      expect(body.refundsCents, "the refund is still listed").toBe(purchase);
      expect(body.topPayees, "nobody was paid this month").toEqual([]);
    });
  });

  // Where the money went, biggest first.
  test("top payees: most first, five at most, a bill under its payee's name", async ({
    request,
  }) => {
    expected(
      "seven payees sent; the five who got the most, most first; Coffee Corner's two card payments together; a bill listed under the payee's name",
    );
    const at = "2026-03-14T10:00:00.000Z";
    // What each payee got this month.
    const got: Record<string, number[]> = {
      "Power Co": [40_000],
      "Coffee Corner": [9_000, 9_500],
      "Book Nook": [15_000],
      "Gas & Go": [12_000],
      "Pet Place": [11_000],
      "Tiny Tea": [1_000],
      "Mini Mart": [500],
    };
    const rows: Row[] = Object.entries(got).flatMap(([name, amounts]) =>
      amounts.map((cents) =>
        name === "Power Co" ? bill(cents, name, at) : card(cents, name, at),
      ),
    );
    const response = await ask(request, {
      month: "2026-03",
      transactions: rows,
    });
    await expectStatus(response, 200, "the service answers");
    const body = await response.json();
    fact(
      "top payees",
      body.topPayees.map((p: { name: string }) => p.name),
    );

    // The order the test expects: by total, most first.
    const ranked = Object.entries(got)
      .map(([name, amounts]) => ({
        name,
        spentCents: sum(amounts),
        payments: amounts.length,
      }))
      .sort((a, b) => b.spentCents - a.spentCents)
      .slice(0, 5);
    expect(
      body.topPayees,
      "the five who got the most, most first",
    ).toMatchObject(ranked);
    expect(
      body.topPayees.find((p: { name: string }) => p.name === "Power Co")?.type,
      "the bill is listed under the payee's name, as a bill",
    ).toBe("bills");
  });

  // The month before January is December of the year before.
  test("January is compared with December of the year before", async ({
    request,
  }) => {
    expected(
      "month 2026-01: last month is 2025-12, and a December bill counts there",
    );
    const december = 7_700;
    const response = await ask(request, {
      month: "2026-01",
      transactions: [bill(december, "Power Co", "2025-12-31T12:00:00.000Z")],
    });
    await expectStatus(response, 200, "the service answers");
    const body = await response.json();
    expect(body.lastMonth, "the month before January").toBe("2025-12");
    expect(typeLine(body, "bills").lastMonthCents, "December's bill").toBe(
      december,
    );
    expect(typeLine(body, "bills").thisMonthCents, "nothing in January").toBe(
      0,
    );
  });

  // Only a caller with the secret, the bank, gets an answer.
  test("without the secret, or with a wrong one, the answer is 401 and nothing else", async ({
    request,
  }) => {
    expected(
      "no Authorization, a wrong secret, a non-Bearer header: each 401 NOT_AUTHORIZED with WWW-Authenticate: Bearer and no statistics",
    );
    const body = {
      month: "2026-03",
      transactions: [bill(100, "Power Co", "2026-03-02T10:00:00.000Z")],
    };
    const attempts: Record<string, Record<string, string>> = {
      "no header": {},
      "a wrong secret": { authorization: `Bearer not-${service.secret}` },
      "the secret without Bearer": { authorization: service.secret },
    };
    for (const [what, headers] of Object.entries(attempts)) {
      await test.step(what, async () => {
        const response = await ask(request, body, headers);
        await expectStatus(response, 401, `${what} is refused`);
        expect(
          response.headers()["www-authenticate"],
          "it says how to sign",
        ).toBe("Bearer");
        const answer = await response.json();
        expect(answer.code, "a stable code").toBe("NOT_AUTHORIZED");
        expect(answer.types, "no statistics in a refusal").toBeUndefined();
      });
    }
  });

  // A body too big is refused before the service reads it all.
  test("a body over the size limit is refused with 413", async ({
    request,
  }) => {
    expected("a JSON body just over 8 MB: 413 BODY_TOO_LARGE");
    // One description long enough that the body passes the 8 MB limit.
    const big = "x".repeat(8 * 1024 * 1024);
    const response = await ask(request, {
      month: "2026-03",
      transactions: [
        {
          ...bill(100, "Power Co", "2026-03-02T10:00:00.000Z"),
          description: big,
        },
      ],
    });
    await expectStatus(response, 413, "the body is over the limit");
    expect((await response.json()).code, "a stable code").toBe(
      "BODY_TOO_LARGE",
    );
  });

  // The two limits agree: the most rows a call may carry, each as big as the
  // bank sends them, fit under the size limit (2 MB did not, 2026-12-07).
  // The row limit holds exactly: the most the bank ever sends, and not one
  // more.
  test("20,000 full-size rows are accepted, and one more row is refused", async ({
    request,
  }) => {
    expected(
      "20,000 transfers with full ids, as the bank sends them: 200, all counted; 20,001: 400 naming transactions",
    );
    const at = "2026-03-20T10:00:00.000Z";
    const rows = Array.from({ length: 20_000 }, (_, i) =>
      paid("transfer_out", 100, at, {
        accountId: "3f2b9c1e-7a4d-4e8b-9c2a-1b2c3d4e5f60",
        transferId: `8e7d6c5b-4a39-4281-9706-${String(i).padStart(12, "0")}`,
        counterparty: "PB-1000-0001",
        description: "Transfer to PB-1000-0001",
      }),
    );
    const bytes = Buffer.byteLength(
      JSON.stringify({ month: "2026-03", transactions: rows }),
    );
    fact("body size", `${(bytes / 1024 / 1024).toFixed(1)} MB`);

    await test.step("20,000 rows", async () => {
      const response = await ask(request, {
        month: "2026-03",
        transactions: rows,
      });
      await expectStatus(
        response,
        200,
        "the most rows allowed fit the size limit",
      );
      expect(
        typeLine(await response.json(), "transfers").thisMonthCents,
        "every row was counted",
      ).toBe(rows.length * 100);
    });

    await test.step("20,001 rows", async () => {
      const response = await ask(request, {
        month: "2026-03",
        transactions: [...rows, rows[0]],
      });
      await expectStatus(response, 400, "one row past the most allowed");
      expect(
        Object.keys((await response.json()).errors),
        "it names the list",
      ).toEqual(["transactions"]);
    });
  });

  // Bad input is refused in words a developer can act on, never a stack
  // trace.
  test("bad input gets a plain 400 that names the field, never a stack", async ({
    request,
  }) => {
    expected(
      "a wrong month and no list: 400 INVALID_INPUT naming month and transactions; a row with a fraction of a cent: names transactions[0]; not JSON: 400 INVALID_JSON; not JSON content: 415; no answer carries a stack; an unknown kind is skipped and counted",
    );
    await test.step("a month that doesn't exist, and no list of rows", async () => {
      const response = await ask(request, { month: "2026-13" });
      await expectStatus(response, 400, "the input is refused");
      const answer = await response.json();
      expect(answer.code, "a stable code").toBe("INVALID_INPUT");
      expect(
        Object.keys(answer.errors).sort(),
        "both fields are named",
      ).toEqual(["month", "transactions"]);
      expect(JSON.stringify(answer), "no stack trace").not.toMatch(
        /at .+\.js:\d+/,
      );
    });

    await test.step("a row with a fraction of a cent", async () => {
      const row = {
        ...bill(100, "Power Co", "2026-03-02T10:00:00.000Z"),
        amountCents: 1.5,
      };
      const response = await ask(request, {
        month: "2026-03",
        transactions: [row],
      });
      await expectStatus(response, 400, "the row is refused");
      expect(
        Object.keys((await response.json()).errors),
        "the row is named",
      ).toEqual(["transactions[0]"]);
    });

    await test.step("a body that isn't JSON", async () => {
      const response = await request.post(`${service.baseURL}/v1/insights`, {
        headers: {
          authorization: `Bearer ${service.secret}`,
          "content-type": "application/json",
        },
        // Raw bytes: a string with a JSON content type would be sent quoted,
        // which is valid JSON.
        data: Buffer.from("{not json"),
      });
      await expectStatus(response, 400, "the body is refused");
      expect((await response.json()).code, "a stable code").toBe(
        "INVALID_JSON",
      );
    });

    await test.step("a body sent as plain text", async () => {
      const response = await request.post(`${service.baseURL}/v1/insights`, {
        headers: {
          authorization: `Bearer ${service.secret}`,
          "content-type": "text/plain",
        },
        data: "{}",
      });
      await expectStatus(response, 415, "only JSON is read");
    });

    await test.step("a kind of row the service doesn't know is skipped, not refused", async () => {
      const response = await ask(request, {
        month: "2026-03",
        transactions: [received("interest", 300, "2026-03-02T10:00:00.000Z")],
      });
      await expectStatus(response, 200, "a new kind never breaks the page");
      const answer = await response.json();
      expect(answer.skippedRows, "the row is counted as skipped").toBe(1);
      expect(answer.moneyInCents, "and not counted as money").toBe(0);
    });
  });

  // No secret, or a short one, and the service won't start at all.
  test("it refuses to start without a secret of at least 16 characters", async () => {
    expected(
      "no INSIGHTS_SECRET, and one of 15 characters: the service exits with code 1 and says why",
    );
    for (const [what, settings] of Object.entries({
      "no secret": {},
      "a secret of 15 characters": { INSIGHTS_SECRET: "x".repeat(15) },
    })) {
      await test.step(what, async () => {
        const result = await insightsStartRefusal(settings);
        fact(what, result.output.trim());
        expect(result.code, `${what}: it exits with code 1`).toBe(1);
        expect(result.output, "it says what to set").toContain(
          "INSIGHTS_SECRET",
        );
      });
    }
  });
});
