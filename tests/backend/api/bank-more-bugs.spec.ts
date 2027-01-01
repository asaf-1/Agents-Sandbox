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
// The bank helpers: people, money, loans, the shop and GraphQL.
import {
  DEMO,
  PASSWORD,
  addToCart,
  balanceOf,
  buy,
  errorCode,
  graphql,
  historyOf,
  moneyAccounts,
  refundOrder,
  requestLoan,
  ownProduct,
  signIn,
  signUpCustomer,
  uniqueEmail,
  uniqueRunKey,
} from "../../../framework/helpers/bank";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// Five planted bugs in parts of the bank that had none
// (md/plans/insights-service-plan.md, Part 7): sign-up, loans, the shop's
// loyalty tier, price alerts and a bank freeze on a card. Each is armed for
// one run key only, and every test shows the bug with the run key and the
// right answer without it. No two tests share data: each test makes a product
// of its own (ownProduct) and touches only that one.

// A sign-up from a visitor of its own, with a run key or none; returns the
// answer unchecked.
async function register(
  visitor: APIRequestContext,
  email: string,
  runKey?: string,
) {
  const visitorApi = new BankApi(visitor);
  fact("sign-up", `${email}${runKey ? " (armed)" : ""}`);
  return visitorApi.people.registerBankAccount({
    query: runKey ? `?runKey=${encodeURIComponent(runKey)}` : "",
    data: {
      fullName: "Email Case",
      email,
      password: PASSWORD,
      acceptTerms: true,
    },
  });
}

// The customer's price_alert notifications, counted. Reading them is a
// request too, so it runs the alert check first.
async function alertNotifications(request: APIRequestContext, query = "") {
  const bankApi = new BankApi(request);
  const response = await bankApi.notifications.listNotifications({
    query: query,
  });
  await expectStatus(response, 200, "the notifications are listed");
  const { notifications } = await response.json();
  return notifications.filter((n: { kind: string }) => n.kind === "price_alert")
    .length;
}

// One of the customer's alerts, as the list shows it.
async function alertById(
  request: APIRequestContext,
  id: string,
  query = "",
): Promise<{ id: string; status: string }> {
  const bankApi = new BankApi(request);
  const response = await bankApi.exchange.listPriceAlerts({ query: query });
  await expectStatus(response, 200, "the alerts are listed");
  const found = (await response.json()).alerts.find(
    (alert: { id: string }) => alert.id === id,
  );
  expect(found, `alert ${id} is listed`).toBeDefined();
  return found;
}

test.describe("Planted bugs in sign-up, loans, loyalty, alerts and cards", () => {
  // Sign-up keeps the capitals; log-in lowers them.
  test("bankSignupEmailCase: an email signed up with capitals can't log in, and makes a second account", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "armed: sign-up with capitals 201, log-in with the same text 401 INVALID_CREDENTIALS, the same email in lower case signs up again 201; without the run key: log-in 200, and the lower-case email is 409 EMAIL_TAKEN",
    );
    const runKey = uniqueRunKey("signup-email-case");
    await armFlags(request, runKey, { bankSignupEmailCase: true });
    const visitors: APIRequestContext[] = [];
    const visitor = async () => {
      const made = await playwright.request.newContext({ baseURL });
      visitors.push(made);
      return made;
    };
    try {
      await test.step("armed: the account can't be entered, and has a twin", async () => {
        const email = uniqueEmail("Case.Armed");
        await expectStatus(
          await register(await visitor(), email, runKey),
          201,
          "the sign-up is accepted",
        );
        const login = await new BankApi(await visitor()).people.bankLogin({
          data: { email, password: PASSWORD },
        });
        await expectStatus(login, 401, "the same email can't log in");
        expect((await login.json()).code, "as if the password were wrong").toBe(
          "INVALID_CREDENTIALS",
        );
        await expectStatus(
          await register(await visitor(), email.toLowerCase(), runKey),
          201,
          "the lower-case email makes a second account",
        );
      });
      await test.step("not armed: one account, and it logs in", async () => {
        const email = uniqueEmail("Case.Plain");
        await expectStatus(
          await register(await visitor(), email),
          201,
          "the sign-up is accepted",
        );
        await expectStatus(
          await new BankApi(await visitor()).people.bankLogin({
            data: { email, password: PASSWORD },
          }),
          200,
          "the same email logs in",
        );
        const twin = await register(await visitor(), email.toLowerCase());
        await expectStatus(twin, 409, "the lower-case email is the same one");
        expect((await twin.json()).code, "already taken").toBe("EMAIL_TAKEN");
      });
    } finally {
      await Promise.all(visitors.map((made) => made.dispose()));
    }
  });

  // A rejection that pays.
  test("bankLoanRejectPays: a rejected loan still pays the money in", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "armed: an Admin rejects a loan, 200 rejected, and Checking grows by the loan with a loan_disbursement row; without the run key: a second loan rejected, Checking unchanged",
    );
    const runKey = uniqueRunKey("loan-reject-pays");
    await armFlags(request, runKey, { bankLoanRejectPays: true });
    const admin = await playwright.request.newContext({ baseURL });
    const adminApi = new BankApi(admin);
    try {
      await signIn(admin, DEMO.admin);
      await signUpCustomer(request, "Rejected But Paid");
      const [checking] = (await moneyAccounts(request)).accounts;
      // An Admin rejects a loan, with the run key or without.
      const reject = (loanId: string, query = "") =>
        adminApi.staff.decideLoan(loanId, {
          query: query,
          data: { decision: "reject", note: "Income too low." },
        });

      await test.step("armed: rejected, and paid", async () => {
        const loan = await requestLoan(request, checking.id);
        const before = await balanceOf(request, checking.id);
        const answer = await reject(loan.id, `?runKey=${runKey}`);
        await expectStatus(answer, 200, "the rejection is saved");
        const decided = (await answer.json()).loan;
        expect(decided.status, "it says rejected").toBe("rejected");
        const after = await balanceOf(request, checking.id);
        fact("balance", `${before} -> ${after}`);
        expect(after, "the loan was paid in anyway").toBe(
          before + decided.amountCents,
        );
        const paid = (await historyOf(request, checking.id)).filter(
          (row) => row.kind === "loan_disbursement",
        );
        expect(paid, "with a loan payment row").toHaveLength(1);
      });
      await test.step("not armed: rejected, and nothing paid", async () => {
        const loan = await requestLoan(request, checking.id);
        const before = await balanceOf(request, checking.id);
        await expectStatus(
          await reject(loan.id),
          200,
          "the rejection is saved",
        );
        expect(await balanceOf(request, checking.id), "no money arrived").toBe(
          before,
        );
      });
    } finally {
      await admin.dispose();
    }
  });

  // A refunded order still counted towards the discount.
  test("bankLoyaltyCountsRefunds: a refunded order still buys the loyalty discount", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "six of a $190 product of its own bought (over the $1,000.00 tier) and refunded, then a $175 product of its own in the cart: without the run key, the cart and GraphQL's cart give 0%; armed, both give 2% and checkout charges the lower price",
    );
    const bankApi = new BankApi(request);
    const runKey = uniqueRunKey("loyalty-refunds");
    await armFlags(request, runKey, { bankLoyaltyCountsRefunds: true });
    const admin = await playwright.request.newContext({ baseURL });
    try {
      await test.step("a big order, refunded, and something new in the cart", async () => {
        await signIn(admin, DEMO.admin);
        const bigProduct = await ownProduct(admin, {
          stock: 20,
          listPriceCents: 19_000,
        });
        const cartProduct = await ownProduct(admin, {
          stock: 5,
          listPriceCents: 17_500,
        });
        await signUpCustomer(request, "Loyal Refunder");
        const { order } = await buy(request, bigProduct.id, 6);
        expect(order.totalCents, "past the first tier").toBeGreaterThanOrEqual(
          100_000,
        );
        await expectStatus(
          await refundOrder(admin, order.id),
          200,
          "the Admin refunds the order",
        );
        await expectStatus(
          await addToCart(request, cartProduct.id),
          201,
          "its own product goes in the cart",
        );
      });
      // The cart over REST and GraphQL, with a run key or without.
      const cartOf = async (query = "") => {
        const response = await bankApi.shop.getCart({ query: query });
        await expectStatus(response, 200, "the cart is read");
        return response.json();
      };
      const graphqlCart = async (key?: string) =>
        (
          await graphql<{
            cart: { discountBasisPoints: number; totalCents: number };
          }>(
            request,
            "{ cart { discountBasisPoints totalCents } }",
            undefined,
            key,
          )
        ).data?.cart;

      await test.step("not armed: the refund leaves no discount", async () => {
        expect((await cartOf()).discountBasisPoints, "REST: no discount").toBe(
          0,
        );
        expect(
          (await graphqlCart())?.discountBasisPoints,
          "GraphQL: no discount",
        ).toBe(0);
      });
      await test.step("armed: the refunded money still counts", async () => {
        const cart = await cartOf(`?runKey=${runKey}`);
        fact("armed cart", cart);
        expect(cart.discountBasisPoints, "REST: 2% off").toBe(200);
        expect(
          (await graphqlCart(runKey))?.discountBasisPoints,
          "GraphQL: 2% off",
        ).toBe(200);
        const [checking] = (await moneyAccounts(request)).accounts;
        const paid = await bankApi.shop.checkout({
          query: `?runKey=${runKey}`,
          data: {
            accountId: checking.id,
            expectedTotalCents: cart.totalCents,
          },
        });
        await expectStatus(paid, 201, "checkout takes the discounted total");
        expect(
          (await paid.json()).order.discountBasisPoints,
          "and charges it",
        ).toBe(200);
      });
    } finally {
      await admin.dispose();
    }
  });

  // An alert that is never marked fired.
  test("bankAlertRepeats: a price alert tells the customer again on every request", async ({
    request,
  }) => {
    expected(
      "an ETH alert below 1.5x the price, already reached: armed, three more requests leave it armed with at least 3 price_alert notifications; without the run key, it fires, is marked fired, and the count stops",
    );
    const bankApi = new BankApi(request);
    const runKey = uniqueRunKey("alert-repeats");
    const armed = `?runKey=${runKey}`;
    await armFlags(request, runKey, { bankAlertRepeats: true });
    await signUpCustomer(request, "Alert Repeater");
    const market = await bankApi.exchange.getCoin("ETH");
    await expectStatus(market, 200, "the price is read");
    const price = (await market.json()).priceMicros;
    const created = await bankApi.exchange.createPriceAlert({
      query: armed,
      data: {
        symbol: "ETH",
        direction: "below",
        limitMicros: Math.ceil(price * 1.5),
      },
    });
    await expectStatus(created, 201, "the alert is set");
    const alert = (await created.json()).alert;
    fact("alert", alert.id);

    await test.step("armed: told again on every request, and never marked", async () => {
      for (let visit = 0; visit < 3; visit += 1) {
        await alertById(request, alert.id, armed);
      }
      const told = await alertNotifications(request, armed);
      fact("notifications, armed", told);
      expect(told, "one per request").toBeGreaterThanOrEqual(3);
      expect(
        (await alertById(request, alert.id, armed)).status,
        "still armed",
      ).toBe("armed");
    });
    await test.step("not armed: fired once, marked, and quiet after", async () => {
      expect((await alertById(request, alert.id)).status, "marked fired").toBe(
        "fired",
      );
      const once = await alertNotifications(request);
      await alertById(request, alert.id);
      await alertById(request, alert.id);
      expect(await alertNotifications(request), "no more notifications").toBe(
        once,
      );
    });
  });

  // The customer undoing the bank's freeze.
  test("bankCardUnfreezeOwn: a customer unfreezes a card the bank froze, through REST and GraphQL", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "an Admin freezes the card: without the run key, the customer's unfreeze is 403 CARD_FROZEN_BY_BANK over REST and GraphQL; armed, both unfreeze it to active",
    );
    const bankApi = new BankApi(request);
    const runKey = uniqueRunKey("card-unfreeze");
    await armFlags(request, runKey, { bankCardUnfreezeOwn: true });
    const admin = await playwright.request.newContext({ baseURL });
    const adminApi = new BankApi(admin);
    try {
      await signIn(admin, DEMO.admin);
      await signUpCustomer(request, "Card Thawer");
      const [checking] = (await moneyAccounts(request)).accounts;
      const issued = await bankApi.cards.createCard({
        data: { accountId: checking.id },
      });
      await expectStatus(issued, 201, "the card is issued");
      const card = (await issued.json()).card;
      fact("card", card.id);
      // The Admin freezes it.
      const bankFreeze = async () =>
        expectStatus(
          await adminApi.staff.adminUpdateCard(card.id, {
            data: { status: "frozen" },
          }),
          200,
          "the Admin freezes the card",
        );
      // The customer's unfreeze through GraphQL, with a run key or without.
      const graphqlThaw = (key?: string) =>
        graphql<{ updateCard: { status: string; frozenBy: string | null } }>(
          request,
          "mutation Thaw($id: ID!) { updateCard(id: $id, status: ACTIVE) { status frozenBy } }",
          { id: card.id },
          key,
        );

      await test.step("not armed: only the bank can unfreeze it", async () => {
        await bankFreeze();
        const rest = await bankApi.cards.updateCard(card.id, {
          data: { status: "active" },
        });
        await expectStatus(rest, 403, "REST refuses");
        expect((await rest.json()).code, "the bank froze it").toBe(
          "CARD_FROZEN_BY_BANK",
        );
        expect(errorCode(await graphqlThaw()), "GraphQL refuses").toBe(
          "CARD_FROZEN_BY_BANK",
        );
      });
      await test.step("armed: REST unfreezes it", async () => {
        const rest = await bankApi.cards.updateCard(card.id, {
          query: `?runKey=${runKey}`,
          data: { status: "active" },
        });
        await expectStatus(rest, 200, "REST takes it");
        expect((await rest.json()).card, "active again").toMatchObject({
          status: "active",
          frozenBy: null,
        });
      });
      await test.step("armed: GraphQL unfreezes it", async () => {
        await bankFreeze();
        const answer = await graphqlThaw(runKey);
        expect(answer.errors, "no error").toBeUndefined();
        expect(answer.data?.updateCard, "active again").toEqual({
          status: "ACTIVE",
          frozenBy: null,
        });
      });
    } finally {
      await admin.dispose();
    }
  });
});
