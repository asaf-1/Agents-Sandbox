// axe-core's Playwright runner, which checks a page for accessibility problems.
import AxeBuilder from "@axe-core/playwright";
// The types of a browser, a request context and the playwright fixture.
import type {
  APIRequestContext,
  Browser,
  PlaywrightWorkerArgs,
} from "@playwright/test";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// A status check that says what the server answered.
import { expectStatus } from "../../../framework/helpers/apiCheck";
// The bank's helpers: customers, money, the shop, and money as pages print it.
import {
  addFunds,
  addPayee,
  buy,
  ownProduct,
  moneyAccounts,
  sendMoney,
  signUpCustomer,
  usd,
} from "../../../framework/helpers/bank";
// Money read back off the page.
import { centsOf } from "../../../framework/helpers/bankUi";
// A short-lived bank server with its own settings.
import { startBankServer } from "../../../framework/helpers/bankServer";
// What the browser must never show: errors, failed requests.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The Insights service, and a gate a test can make slow, down or broken.
import {
  startInsightsGate,
  startInsightsServer,
  type InsightsGate,
  type InsightsServer,
} from "../../../framework/helpers/insightsServer";
// The Insights page.
import {
  INSIGHTS_TYPES,
  InsightsPage,
} from "../../../framework/pom/InsightsPage";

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

// A browser page on the test's own bank, a customer signed up on it, and
// their two accounts. The page's request context shares its cookies.
async function customer(browser: Browser, fullName: string) {
  const context = await browser.newContext({ baseURL: bank.baseURL });
  const page = await context.newPage();
  await signUpCustomer(page.request, fullName);
  const [checking, savings] = (await moneyAccounts(page.request)).accounts;
  fact("checking", checking.id);
  fact("savings", savings.id);
  return { context, page, insights: new InsightsPage(page), checking, savings };
}

// Someone else on the same bank, for a transfer to another customer.
async function someoneElse(playwright: PlaywrightWorkerArgs["playwright"]) {
  const api = await playwright.request.newContext({ baseURL: bank.baseURL });
  await signUpCustomer(api, "Insights Someone Else");
  const [account] = (await moneyAccounts(api)).accounts;
  return { api, account };
}

// Pays a bill to a new payee.
async function payBill(
  api: APIRequestContext,
  fromAccountId: string,
  payee: string,
  amountCents: number,
) {
  const added = await addPayee(api, payee, "ACC-100234");
  const paid = await api.post("/api/bank/bill-payments", {
    data: { fromAccountId, payeeId: added.id, amountCents },
  });
  await expectStatus(paid, 201, `the bill to ${payee} is paid`);
}

// This month by name, as the page writes it for an en-US customer.
function thisMonthName(): string {
  return new Date().toLocaleDateString("en-US", {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

test.describe("Insights page (/app/insights)", () => {
  // The page shows the customer's real month, and says how it counts.
  test("each figure is what the customer did, the types add up to the total, and the page explains itself", async ({
    browser,
    playwright,
  }) => {
    expected(
      "a bill, a transfer to someone else, a deposit and a shop order: each type's figure is what was paid, the five add up to the total, money in is the deposit, money out the total; the month and the four how-it-works lines show; no browser errors",
    );
    const bill = 12_050;
    const toSomeone = 7_500;
    const deposit = 42_000;
    const { context, page, insights, checking } = await customer(
      browser,
      "Insights Page Customer",
    );
    const other = await someoneElse(playwright);
    const problems = watchBrowser(page, bank.baseURL);
    try {
      const order = await test.step("pay, send, deposit and shop", async () => {
        await payBill(page.request, checking.id, "City Power", bill);
        const sent = await sendMoney(page.request, {
          fromAccountId: checking.id,
          toAccountNumber: other.account.number,
          amountCents: toSomeone,
        });
        await expectStatus(sent, 201, "the transfer to someone else is made");
        await addFunds(page.request, checking.id, deposit);
        // A product of the test's own, so no other test moves it.
        const product = await ownProduct(page.request);
        return (await buy(page.request, product.id)).order;
      });
      const spent = bill + toSomeone + order.totalCents;

      await test.step("open Insights", async () => {
        await insights.goto();
        await insights.waitForNumbers("all");
      });

      await test.step("each type shows what was paid", async () => {
        await expect(insights.typeAmount("bills"), "Bills").toHaveText(
          usd(bill),
        );
        await expect(insights.typeAmount("transfers"), "Transfers").toHaveText(
          usd(toSomeone),
        );
        await expect(insights.typeAmount("shop"), "Shop").toHaveText(
          usd(order.totalCents),
        );
        await expect(insights.typeAmount("cards"), "no card").toHaveText(
          usd(0),
        );
        await expect(insights.typeAmount("coins"), "no coin").toHaveText(
          usd(0),
        );
      });

      await test.step("the types add up to the total, and money in and out", async () => {
        const amounts = await insights.typeAmounts();
        fact("types", JSON.stringify(amounts));
        const added = INSIGHTS_TYPES.reduce(
          (sum, type) => sum + centsOf(amounts[type]),
          0,
        );
        await expect(insights.total, "the total spent").toHaveText(usd(spent));
        expect(added, "the five types add up to the total").toBe(
          centsOf(await insights.total.innerText()),
        );
        await expect(insights.moneyIn, "money in is the deposit").toHaveText(
          usd(deposit),
        );
        await expect(
          insights.moneyOut,
          "money out is what was spent",
        ).toHaveText(usd(spent));
        await expect(
          insights.net,
          "what was kept, or spent beyond it",
        ).toContainText(usd(Math.abs(deposit - spent)));
      });

      await test.step("the page explains itself: the month and how it counts", async () => {
        await expect(insights.month, "the month, in UTC").toContainText(
          thisMonthName(),
        );
        for (const line of [
          "calendar month in UTC",
          "own accounts isn't spending",
          "shop refund lowers Shop",
          "opening balance isn't money in",
        ]) {
          await expect(insights.how, `the note says: ${line}`).toContainText(
            line,
          );
        }
      });

      expect(
        problems.problems(),
        "no errors or failed requests in the browser",
      ).toEqual([]);
    } finally {
      await Promise.all([context.close(), other.api.dispose()]);
    }
  });

  // The change column shows arrows, not words (his word, 2026-12-14: "show
  // arrow in red and green for pos and neg instead of text"), coloured by the
  // sign ("arrow and numbers should be in green if its a + only minus get
  // red"): a green arrow up and the amount when this month is more, a grey
  // dash for no change. A screen reader still hears "more" or "The same". (A
  // red arrow down needs spending last month, which a customer made today
  // cannot have.)
  test("the change column shows a green arrow up when this month is more, and a grey dash for no change", async ({
    browser,
  }) => {
    expected(
      "a bill paid this month: Bills' change is a green arrow up with the bill's amount, read out as more; Cards, with nothing either month, is a grey dash read out as The same",
    );
    const bill = 9_900;
    const { context, page, insights, checking } = await customer(
      browser,
      "Insights Arrows Customer",
    );
    try {
      await test.step("pay a bill, then open Insights", async () => {
        await payBill(page.request, checking.id, "Water Works", bill);
        await insights.goto();
        await insights.waitForNumbers("all");
      });

      await test.step("Bills: a green arrow up and the amount", async () => {
        const bills = insights
          .change("bills")
          .locator('[data-direction="more"]');
        await expect(bills, "Bills went up").toBeVisible();
        await expect(
          bills.locator(".insights-arrow"),
          "an arrow, not a word",
        ).toBeVisible();
        await expect(bills, "the amount, read out as more").toHaveText(
          `${usd(bill)} more`,
        );
        // Green: the site's own colour for going up (--up).
        const colours = await bills.evaluate((el) => ({
          shown: getComputedStyle(el).color,
          green: getComputedStyle(document.documentElement)
            .getPropertyValue("--up")
            .trim(),
        }));
        fact("colours", JSON.stringify(colours));
        const probe = await page.evaluate((green) => {
          const span = document.createElement("span");
          span.style.color = green;
          document.body.append(span);
          const value = getComputedStyle(span).color;
          span.remove();
          return value;
        }, colours.green);
        expect(colours.shown, "the arrow and amount are green").toBe(probe);
      });

      await test.step("Cards: a grey dash, read out as The same", async () => {
        const cards = insights
          .change("cards")
          .locator('[data-direction="same"]');
        await expect(cards.locator(".insights-arrow"), "a dash").toBeVisible();
        await expect(cards, "read out as The same").toHaveText("The same");
      });
    } finally {
      await context.close();
    }
  });

  // Picking an account recounts the page for that account only.
  test("the account dropdown counts one account at a time", async ({
    browser,
  }) => {
    expected(
      "a move Checking to Savings: All accounts leaves it out (Transfers $0.00, money in $0.00, '1 move … left out'); Checking alone shows it as Transfers; Savings alone as money in",
    );
    const move = 25_000;
    const { context, page, insights, checking, savings } = await customer(
      browser,
      "Insights Dropdown",
    );
    try {
      const moved = await sendMoney(page.request, {
        fromAccountId: checking.id,
        toAccountNumber: savings.number,
        amountCents: move,
      });
      await expectStatus(moved, 201, "the move to Savings is made");
      await insights.goto();
      await insights.waitForNumbers("all");

      await test.step("the dropdown offers all accounts and each one", async () => {
        await expect(
          insights.account.locator("option"),
          "its choices",
        ).toHaveText([
          "All accounts (2)",
          `${checking.name} · ${checking.number}`,
          `${savings.name} · ${savings.number}`,
        ]);
      });
      // Nothing else was spent, so the spending card shows its "nothing
      // spent yet" line instead of bars.
      await test.step("All accounts: the move is left out", async () => {
        await expect(insights.total, "not spending").toHaveText(usd(0));
        await expect(insights.empty, "nothing spent yet").toBeVisible();
        await expect(insights.moneyIn, "not money in").toHaveText(usd(0));
        await expect(
          insights.foot,
          "the page says it was left out",
        ).toContainText("1 move between your own accounts left out");
      });
      await test.step("Checking alone: it left as a transfer", async () => {
        await insights.pickAccount(checking.id);
        await expect(insights.typeAmount("transfers"), "Transfers").toHaveText(
          usd(move),
        );
        await expect(insights.moneyIn, "nothing came in").toHaveText(usd(0));
      });
      await test.step("Savings alone: it arrived as money in", async () => {
        await insights.pickAccount(savings.id);
        await expect(insights.moneyIn, "money in").toHaveText(usd(move));
        await expect(insights.total, "nothing left Savings").toHaveText(usd(0));
      });
    } finally {
      await context.close();
    }
  });

  // Every type and payee name is a link to where that money was spent.
  test("each name opens the page it comes from", async ({ browser }) => {
    expected(
      "a bill's payee opens Bill pay, the shop opens your shop orders, a coin opens its market page, the Transfers type opens the Bank page, and Back returns to Insights",
    );
    const { context, page, insights, checking } = await customer(
      browser,
      "Insights Links",
    );
    try {
      await test.step("pay a bill, shop, and buy BTC", async () => {
        await payBill(page.request, checking.id, "City Power", 9_900);
        await buy(page.request, (await ownProduct(page.request)).id);
        const quote = await page.request.post("/api/bank/trades/quote", {
          data: { symbol: "BTC", side: "buy", spendCents: 20_000 },
        });
        expect(quote.ok(), `BTC is quoted: ${await quote.text()}`).toBe(true);
        const filled = await page.request.post("/api/bank/trades", {
          data: { quoteId: (await quote.json()).id, accountId: checking.id },
        });
        await expectStatus(filled, 201, "BTC is bought");
      });
      await insights.goto();
      await insights.waitForNumbers("all");

      const cases: [
        string,
        () => ReturnType<InsightsPage["typeLink"]>,
        RegExp,
      ][] = [
        [
          "the bill's payee",
          () => insights.payeeLink("City Power"),
          /\/app\/bank\/bills$/,
        ],
        [
          "the shop",
          () => insights.payeeLink("Sandbox Bank gear shop"),
          /\/app\/shop\/orders$/,
        ],
        ["the coin", () => insights.payeeLink("BTC"), /\/app\/markets\/BTC$/],
        [
          "the Transfers type",
          () => insights.typeLink("transfers"),
          /\/app\/bank$/,
        ],
        [
          "the Cards type",
          () => insights.typeLink("cards"),
          /\/app\/bank\/cards$/,
        ],
      ];
      for (const [what, link, address] of cases) {
        await test.step(`${what} opens its page, and Back returns`, async () => {
          await link().click();
          await expect(page, `${what} opens its page`).toHaveURL(address);
          await page.goBack();
          await insights.waitForNumbers("all");
        });
      }
    } finally {
      await context.close();
    }
  });

  // The fallback, as the customer sees it.
  test("when the service can't answer, the page says why, Try again brings the numbers back, and the rest of the bank works", async ({
    browser,
  }) => {
    expected(
      "service down: 'Insights isn't available right now' with the reason, the dropdown and the note still there, no cards; service back and Try again: the numbers; the sidebar's Bank opens the accounts meanwhile",
    );
    const { context, page, insights } = await customer(
      browser,
      "Insights Down",
    );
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
        await page.getByTestId("nav-link-bank").click();
        await expect(
          page.getByTestId("bank-total"),
          "the accounts open",
        ).toBeVisible();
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

  // axe finds nothing on either state of the page.
  test("no accessibility problems, with the numbers and with the not-available note", async ({
    browser,
  }) => {
    expected(
      "axe inside the page: no violations with this month's numbers, none with 'not available'",
    );
    const { context, page, insights, checking } = await customer(
      browser,
      "Insights A11y",
    );
    try {
      await payBill(page.request, checking.id, "City Power", 5_000);
      for (const [what, mode] of [
        ["with the numbers", "forward"],
        ["with the not-available note", "drop"],
      ] as const) {
        await test.step(what, async () => {
          gate.setMode(mode);
          await insights.goto();
          if (mode === "forward") await insights.waitForNumbers("all");
          else await expect(insights.unavailable).toBeVisible();
          const results = await new AxeBuilder({ page })
            .include('[data-testid="insights-page"]')
            .analyze();
          fact(
            `violations ${what}`,
            results.violations.map((v) => v.id),
          );
          expect(results.violations, `no axe violations ${what}`).toEqual([]);
        });
      }
    } finally {
      await context.close();
    }
  });
});
