// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Arms a planted bug for one runKey.
import { armFlags } from "../../../../framework/helpers/flags";
// A status check that says what the server answered.
import { expectStatus } from "../../../../framework/helpers/apiCheck";
// The bank helpers: people, money, bills and the shop.
import {
  addFunds,
  addPayee,
  moneyAccounts,
  sendMoney,
  signUpCustomer,
  uniqueRunKey,
} from "../../../../framework/helpers/bank";
// The Insights page.
import { InsightsPage } from "../../../../framework/pom/money/InsightsPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// Insights' five planted bugs (md/plans/insights-service-plan.md, Part 7),
// each armed for one run key only. Every test shows its bug with the run key
// and the right answer without it, on the same customer. Three live in the
// Insights service, which holds no run keys: the bank sends the ones armed for
// its caller (bank/insights.js). One is on the page, one in the bank. The
// suite's bank runs with the service beside it (playwright.config.ts).
// No two tests share data: each test makes a product of its own (ownProduct)
// and touches only that one.

test.describe("Insights' planted bugs", () => {
  // The share of each type divided by income instead of by spending.
  test("insightsShareOfIncome: the spending shares on the page don't add up to 100%", async ({
    page,
    playwright,
    baseURL,
  }) => {
    expected(
      "$200.00 of bills and $300.00 to someone else, with $1,000.00 in: armed, the page shows Bills 20% and Transfers 30% (50% in all); without the run key, 40% and 60% (100%)",
    );
    const bankApi = new BankApi(page.request);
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
          await bankApi.bills.payBill({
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
});
