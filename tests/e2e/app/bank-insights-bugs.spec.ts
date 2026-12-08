// The type of a request context.
import type { APIRequestContext } from "@playwright/test";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// Arms a planted bug for one runKey.
import { armFlags } from "../../../framework/helpers/flags";
// A status check that says what the server answered.
import { expectStatus } from "../../../framework/helpers/apiCheck";
// The bank helpers: people, money, bills and the shop.
import {
  DEMO,
  addFunds,
  addPayee,
  buy,
  moneyAccounts,
  refundOrder,
  sendMoney,
  ownProduct,
  signIn,
  signUpCustomer,
  uniqueRunKey,
} from "../../../framework/helpers/bank";
// The Insights page.
import { InsightsPage } from "../../../framework/pom/InsightsPage";

// Insights' five planted bugs (md/plans/insights-service-plan.md, Part 7),
// each armed for one run key only. Every test shows its bug with the run key
// and the right answer without it, on the same customer. Three live in the
// Insights service, which holds no run keys: the bank sends the ones armed for
// its caller (bank/insights.js). One is on the page, one in the bank. The
// suite's bank runs with the service beside it (playwright.config.ts).
// No two tests share data: each test makes a product of its own (ownProduct)
// and touches only that one.

// Asks the bank for Insights ("all" or an account id), with a run key or
// none; the answer must be 200 with the service's numbers.
async function insightsOf(
  request: APIRequestContext,
  account = "all",
  runKey?: string,
) {
  const query = new URLSearchParams({ account });
  if (runKey) query.set("runKey", runKey);
  const response = await request.get(`/api/bank/insights?${query}`);
  await expectStatus(response, 200, "the bank answers Insights");
  const body = await response.json();
  expect(body.available, `the service answered: ${body.reason}`).toBe(true);
  return body;
}

// One spending type's figure for this month.
function thisMonth(
  body: { insights: { types: { type: string; thisMonthCents: number }[] } },
  type: string,
): number | undefined {
  return body.insights.types.find((t) => t.type === type)?.thisMonthCents;
}

test.describe("Insights' planted bugs", () => {
  // The opening balance counted as income, against the page's own note.
  test("insightsOpeningCounted: a new customer's opening balance shows as money in", async ({
    request,
  }) => {
    expected(
      "a new customer who did nothing else: armed, money in is the opening balance of both accounts; without the run key, money in is 0",
    );
    const runKey = uniqueRunKey("insights-opening");
    await armFlags(request, runKey, { insightsOpeningCounted: true });
    await signUpCustomer(request, "Opening Counted");
    const { totalCents } = await moneyAccounts(request);
    fact("opening balance", totalCents);

    await test.step("armed: the opening balance is money in", async () => {
      const armed = await insightsOf(request, "all", runKey);
      expect(armed.insights.moneyInCents, "the whole opening balance").toBe(
        totalCents,
      );
    });
    await test.step("not armed: nothing came in", async () => {
      const plain = await insightsOf(request);
      expect(
        plain.insights.moneyInCents,
        "the opening balance isn't money in",
      ).toBe(0);
    });
  });

  // The share of each type divided by income instead of by spending.
  test("insightsShareOfIncome: the spending shares on the page don't add up to 100%", async ({
    page,
    playwright,
    baseURL,
  }) => {
    expected(
      "$200.00 of bills and $300.00 to someone else, with $1,000.00 in: armed, the page shows Bills 20% and Transfers 30% (50% in all); without the run key, 40% and 60% (100%)",
    );
    const bill = 20_000;
    const toSomeone = 30_000;
    const deposit = 100_000;
    const runKey = uniqueRunKey("insights-share");
    await armFlags(page.request, runKey, { insightsShareOfIncome: true });
    const other = await playwright.request.newContext({ baseURL });
    try {
      await test.step("a customer pays a bill, sends money and gets money in", async () => {
        await signUpCustomer(page.request, "Share Of Income");
        await signUpCustomer(other, "Share Payee");
        const [checking] = (await moneyAccounts(page.request)).accounts;
        const [theirs] = (await moneyAccounts(other)).accounts;
        const payee = await addPayee(page.request, "City Water", "ACC-200111");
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
            toAccountNumber: theirs.number,
            amountCents: toSomeone,
          }),
          201,
          "the transfer is made",
        );
        await addFunds(page.request, checking.id, deposit);
      });

      const insights = new InsightsPage(page);
      await test.step("armed: each share is of money in", async () => {
        await insights.goto(runKey);
        await insights.waitForNumbers("all");
        const shares = await insights.typeShares();
        fact("armed shares", shares);
        expect(shares.bills, "Bills: $200 of $1,000 in").toBe(20);
        expect(shares.transfers, "Transfers: $300 of $1,000 in").toBe(30);
        expect(
          Object.values(shares).reduce((sum, n) => sum + n, 0),
          "the column no longer adds up to 100%",
        ).toBe(50);
      });
      await test.step("not armed: each share is of what was spent", async () => {
        await insights.goto();
        await insights.waitForNumbers("all");
        const shares = await insights.typeShares();
        fact("shares", shares);
        expect(shares.bills, "Bills: $200 of $500 spent").toBe(40);
        expect(shares.transfers, "Transfers: $300 of $500 spent").toBe(60);
        expect(
          Object.values(shares).reduce((sum, n) => sum + n, 0),
          "the column adds up to 100%",
        ).toBe(100);
      });
    } finally {
      await other.dispose();
    }
  });

  // A move between your own accounts counted as spending and as income.
  test("insightsOwnTransferCounted: a move to your own Savings counts as spending and as money in", async ({
    request,
  }) => {
    expected(
      "$250.00 from Checking to own Savings, all accounts: armed, Transfers $250.00, money in $250.00, none left out; without the run key, 0, 0 and one left out",
    );
    const move = 25_000;
    const runKey = uniqueRunKey("insights-own-move");
    await armFlags(request, runKey, { insightsOwnTransferCounted: true });
    await signUpCustomer(request, "Own Move Counted");
    const [checking, savings] = (await moneyAccounts(request)).accounts;
    await expectStatus(
      await sendMoney(request, {
        fromAccountId: checking.id,
        toAccountNumber: savings.number,
        amountCents: move,
      }),
      201,
      "the move to Savings is made",
    );

    await test.step("armed: the move is spending and income", async () => {
      const armed = await insightsOf(request, "all", runKey);
      expect(thisMonth(armed, "transfers"), "counted as Transfers").toBe(move);
      expect(armed.insights.moneyInCents, "and as money in").toBe(move);
      expect(armed.insights.ownTransfersLeftOut, "nothing left out").toBe(0);
    });
    await test.step("not armed: the move is left out", async () => {
      const plain = await insightsOf(request);
      expect(thisMonth(plain, "transfers"), "not spending").toBe(0);
      expect(plain.insights.moneyInCents, "not money in").toBe(0);
      expect(plain.insights.ownTransfersLeftOut, "one move left out").toBe(1);
    });
  });

  // A refund added to Shop instead of taken off it.
  test("insightsRefundAsSpend: a refunded shop order counts as spending twice", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "one its own product order, refunded by an Admin: armed, Shop is twice the order and refunds the order; without the run key, Shop is 0 and refunds the order",
    );
    const runKey = uniqueRunKey("insights-refund");
    await armFlags(request, runKey, { insightsRefundAsSpend: true });
    const admin = await playwright.request.newContext({ baseURL });
    try {
      await signIn(admin, DEMO.admin);
      const product = await ownProduct(admin, { stock: 5 });
      await signUpCustomer(request, "Refund As Spend");
      const { order } = await buy(request, product.id);
      await expectStatus(
        await refundOrder(admin, order.id),
        200,
        "the Admin refunds the order",
      );

      await test.step("armed: the refund adds to Shop", async () => {
        const armed = await insightsOf(request, "all", runKey);
        expect(thisMonth(armed, "shop"), "the order, then its refund").toBe(
          2 * order.totalCents,
        );
        expect(armed.insights.refundsCents, "the refund").toBe(
          order.totalCents,
        );
      });
      await test.step("not armed: the refund takes it off", async () => {
        const plain = await insightsOf(request);
        expect(thisMonth(plain, "shop"), "nothing kept").toBe(0);
        expect(plain.insights.refundsCents, "the refund").toBe(
          order.totalCents,
        );
      });
    } finally {
      await admin.dispose();
    }
  });

  // Someone else's account counted for the caller.
  test("insightsAccountIdor: Insights answers for another customer's account", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "another customer puts $777.00 into their Checking; asked for that account id: armed, 200 with money in $777.00; without the run key, 404 ACCOUNT_NOT_FOUND",
    );
    const theirDeposit = 77_700;
    const runKey = uniqueRunKey("insights-idor");
    await armFlags(request, runKey, { insightsAccountIdor: true });
    const other = await playwright.request.newContext({ baseURL });
    try {
      await signUpCustomer(request, "Insights Snoop");
      await signUpCustomer(other, "Insights Victim");
      const [theirs] = (await moneyAccounts(other)).accounts;
      await addFunds(other, theirs.id, theirDeposit);
      fact("their account", theirs.id);

      await test.step("armed: their numbers come back", async () => {
        const armed = await insightsOf(request, theirs.id, runKey);
        expect(armed.account, "the account asked for").toBe(theirs.id);
        expect(armed.insights.moneyInCents, "their deposit").toBe(theirDeposit);
        expect(
          armed.accounts.map((a: { id: string }) => a.id),
          "the switch still lists only the caller's own accounts",
        ).not.toContain(theirs.id);
      });
      await test.step("not armed: no such account", async () => {
        const plain = await request.get(
          `/api/bank/insights?account=${encodeURIComponent(theirs.id)}`,
        );
        await expectStatus(plain, 404, "someone else's account is refused");
        expect((await plain.json()).code, "a stable code").toBe(
          "ACCOUNT_NOT_FOUND",
        );
      });
    } finally {
      await other.dispose();
    }
  });
});
