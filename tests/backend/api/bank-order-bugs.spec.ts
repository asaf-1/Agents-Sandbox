// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// Arms a planted bug for one runKey.
import { armFlags } from "../../../framework/helpers/flags";
// The bank helpers: accounts, sign up, a unique runKey.
import {
  moneyAccounts,
  signUpCustomer,
  uniqueRunKey,
} from "../../../framework/helpers/bank";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// The limit orders' planted bug, armed for one run key only. The sweep reads
// the flag from the request that triggers it, so the orders are listed with
// the run key in the query. Without the flag the same order waits, which
// api-bank-orders.spec.ts checks.

// With the bug armed, a sell order fills although the price is far below its
// limit.
test("bankSellLimitInverted: a sell order fills below the limit the customer set", async ({
  request,
}) => {
  expected(
    "with bankSellLimitInverted armed: a sell at twice the price fills, below its limit",
  );
  const bankApi = new BankApi(request);
  // Arm the bug for this runKey.
  const runKey = uniqueRunKey("sell-limit-inverted");
  await armFlags(request, runKey, { bankSellLimitInverted: true });

  // A new customer buys $500 of BTC, so there is coin to sell.
  await signUpCustomer(request, "Inverted Customer");
  const [checking] = (await moneyAccounts(request)).accounts;
  fact("checking", checking.id);
  const quote = await (
    await bankApi.exchange.quoteTrade({
      data: { symbol: "BTC", side: "buy", spendCents: 50_000 },
    })
  ).json();
  expect(
    (
      await bankApi.exchange.makeTrade({
        data: { quoteId: quote.id, accountId: checking.id },
      })
    ).status(),
  ).toBe(201);

  // The price now.
  const price = (await (await bankApi.exchange.getCoin("BTC")).json())
    .priceMicros as number;
  // A limit far above today's price: a sell that should wait.
  const limit = price * 2;
  fact("price", price);
  fact("limit", limit);
  const placed = await bankApi.exchange.createOrder({
    data: {
      symbol: "BTC",
      side: "sell",
      accountId: checking.id,
      quantityAtoms: quote.filledAtoms,
      limitMicros: limit,
    },
  });
  expect(placed.status()).toBe(201);
  const order = (await placed.json()).order as { id: string };
  fact("orderId", order.id);

  // Read the orders with the runKey, which runs the armed sweep.
  const list = await (
    await bankApi.exchange.listOrders({ query: `?runKey=${runKey}` })
  ).json();
  const after = list.orders.find((o: { id: string }) => o.id === order.id);
  // Filled, although the price never reached the limit, and below it.
  expect(after.status).toBe("filled");
  expect(after.fillPriceMicros).toBeLessThan(limit);
});
