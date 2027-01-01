// Reads openapi.json from disk, so answers can be checked against the contract.
import { readFileSync } from "node:fs";
// Ajv checks a JSON value against a JSON Schema; ajv-formats adds formats like
// date-time and uuid.
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: people, money, the shop and GraphQL.
import {
  DEMO,
  addToCart,
  balanceOf,
  buy,
  cart,
  checkout,
  errorCode,
  graphql,
  historyOf,
  moneyAccounts,
  ownProduct,
  shopProduct,
  signIn,
  signUpCustomer,
  type ShopOrder,
} from "../../../framework/helpers/bank";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// The gear shop through the API ("a more real back end", phase 2): products
// with real stock, a cart, a checkout that pays from a bank account in one
// database transaction, the loyalty discount, and a retry-safe key.
//
// No two tests share data (the iron rule): every test that looks at, buys or
// counts a product makes its own first (ownProduct, a product nobody else
// ever sees), so neither another test nor another copy or run of this one can
// move its stock. Only the first test reads the shop's own 48, which no test
// changes.

// The shop's own products' list price in cents, from the catalogue's rule:
// $100 plus $15 for each step of the sku number. Used only by the first test,
// which checks the seeded catalogue.
const priceOf = (n: number) => (100 + n * 15) * 100;

// The OpenAPI document's schemas, taught to Ajv once, and a check of one
// answer against one schema.
const ajv = new Ajv2020({
  strict: false,
  allErrors: true,
  validateSchema: false,
});
addFormats(ajv);
ajv.addSchema(
  JSON.parse(readFileSync("bank/openapi.json", "utf8")),
  "openapi.json",
);
function matches(schemaName: string, body: unknown) {
  const check = ajv.compile({
    $ref: `openapi.json#/components/schemas/${schemaName}`,
  });
  const valid = check(body);
  return { valid, errors: check.errors };
}

test.describe("The gear shop (API)", () => {
  // The products now come from the database, in the shape they always had.
  test("the catalogue lists 48 products from the database, with stock", async ({
    request,
  }) => {
    expected(
      "48 products on both APIs; sku-001 is $115 / 11500 cents, Available, with a whole number in stock",
    );
    const bankApi = new BankApi(request);
    // The classic API, as the pages and the contract test read it.
    const classic = await (await bankApi.backOffice.getProducts()).json();
    expect(classic.total).toBe(48);
    const first = classic.products[0];
    fact("sku-001", first);
    expect(first).toMatchObject({
      id: "sku-001",
      price: priceOf(1) / 100,
      currency: "USD",
      status: "Available",
    });
    expect(Number.isInteger(first.stock)).toBe(true);

    // The bank's own shop API: the same products, the price in cents.
    const bank = await (await bankApi.shop.listShopProducts()).json();
    expect(bank.total).toBe(48);
    expect(bank.products[0]).toMatchObject({
      id: "sku-001",
      listPriceCents: priceOf(1),
    });
    expect(bank.loyalty).toBeNull();
  });

  // Signed out: the product, but no personal price and no cart.
  test("a signed-out visitor sees the product but no price of their own", async ({
    request,
  }) => {
    expected(
      "a product of the test's own answers with the product only; adding to cart is 401",
    );
    const product = await ownProduct(request);
    const detail = await shopProduct(request, product.id);
    fact("detail", detail);
    expect(detail.product.listPriceCents).toBe(product.listPriceCents);
    expect(detail.yourPriceCents).toBeUndefined();

    const added = await addToCart(request, product.id);
    expect(added.status()).toBe(401);
  });

  // The whole purchase: cart, checkout, the money, the stock, the order, the
  // history row, the receipt, and privacy.
  test("a customer buys: money and stock go down, the order and its receipt appear", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "3 x the test's own product at its list price: 201; balance down by the total; a shop_purchase row; stock 20 -> 17 on both APIs; cart empty; the order placed with one step; a shop_order notification; another customer gets 404",
    );
    const bankApi = new BankApi(request);
    // A product of the test's own, 20 in stock; the customer signs up.
    const product = await ownProduct(request, { stock: 20 });
    await signUpCustomer(request, "Shop Customer");
    const [checking] = (await moneyAccounts(request)).accounts;

    // Three in the cart, priced at the list price (no discount yet).
    const added = await addToCart(request, product.id, 3);
    expect(added.status()).toBe(201);
    const priced = await cart(request);
    fact("cart", priced);
    expect(priced.itemCount).toBe(3);
    expect(priced.subtotalCents).toBe(3 * product.listPriceCents);
    expect(priced.discountCents).toBe(0);
    expect(priced.totalCents).toBe(priced.subtotalCents);

    // Pay.
    const paid = await checkout(request, checking.id, priced.totalCents);
    expect(paid.status(), await paid.text()).toBe(201);
    const { order, account } = (await paid.json()) as {
      order: ShopOrder;
      account: { balanceCents: number };
    };
    fact("order", order);
    expect(order).toMatchObject({
      status: "placed",
      nextStatus: "packed",
      itemCount: 3,
      totalCents: priced.totalCents,
      accountId: checking.id,
      refundedCents: 0,
    });
    expect(order.lines).toEqual([
      expect.objectContaining({
        productId: product.id,
        quantity: 3,
        unitPriceCents: product.listPriceCents,
      }),
    ]);
    expect(order.events?.map((event) => event.status)).toEqual(["placed"]);

    // The money left the account, with its history row.
    expect(account.balanceCents).toBe(
      checking.balanceCents - priced.totalCents,
    );
    expect(await balanceOf(request, checking.id)).toBe(account.balanceCents);
    const rows = await historyOf(request, checking.id);
    expect(rows[0]).toMatchObject({
      kind: "shop_purchase",
      amountCents: -priced.totalCents,
      description: `Shop order ${order.number}`,
    });

    // The stock went down on both APIs, and the cart is empty.
    expect((await shopProduct(request, product.id)).product.stock).toBe(17);
    const classic = await (
      await bankApi.backOffice.getProduct(product.id)
    ).json();
    expect(classic.product.stock).toBe(17);
    expect((await cart(request)).itemCount).toBe(0);

    // The order is listed, readable in full, and the receipt arrived.
    const mine = await (await bankApi.shop.listMyShopOrders()).json();
    expect(mine.orders.map((item: ShopOrder) => item.id)).toEqual([order.id]);
    const one = await bankApi.shop.getMyShopOrder(order.id);
    expect(one.status()).toBe(200);
    const notes = await (
      await bankApi.notifications.listNotifications()
    ).json();
    expect(
      notes.notifications.some(
        (note: { kind: string; title: string }) =>
          note.kind === "shop_order" && note.title.includes(order.number),
      ),
    ).toBe(true);

    // Someone else's order answers as if it did not exist.
    const other = await playwright.request.newContext({ baseURL });
    const otherApi = new BankApi(other);
    await signUpCustomer(other, "Other Customer");
    const theirs = await otherApi.shop.getMyShopOrder(order.id);
    expect(theirs.status()).toBe(404);
    expect((await theirs.json()).code).toBe("ORDER_NOT_FOUND");
    await other.dispose();
  });

  // The total the customer was shown is a check: a different one charges
  // nothing and says the real total.
  test("a total that doesn't match charges nothing and says the real one", async ({
    request,
  }) => {
    expected(
      "checkout with $1 against the own product's real total: 409 PRICE_CHANGED with totalCents; balance, stock and cart unchanged; no order",
    );
    const bankApi = new BankApi(request);
    const product = await ownProduct(request, { stock: 10 });
    await signUpCustomer(request, "Price Check Customer");
    const [checking] = (await moneyAccounts(request)).accounts;
    await addToCart(request, product.id, 1);

    const refused = await checkout(request, checking.id, 100);
    expect(refused.status()).toBe(409);
    const body = await refused.json();
    fact("answer", body);
    expect(body).toMatchObject({
      code: "PRICE_CHANGED",
      totalCents: product.listPriceCents,
    });

    // Nothing moved.
    expect(await balanceOf(request, checking.id)).toBe(checking.balanceCents);
    expect((await shopProduct(request, product.id)).product.stock).toBe(10);
    expect((await cart(request)).itemCount).toBe(1);
    const mine = await (await bankApi.shop.listMyShopOrders()).json();
    expect(mine.total).toBe(0);
  });

  // A Backordered product can't go in the cart.
  test("a backordered product can't be added to the cart", async ({
    request,
  }) => {
    expected(
      "a Backordered product of the test's own: 409 BACKORDERED and an empty cart",
    );
    const product = await ownProduct(request, { status: "Backordered" });
    await signUpCustomer(request, "Backorder Customer");
    expect((await shopProduct(request, product.id)).product.status).toBe(
      "Backordered",
    );
    const refused = await addToCart(request, product.id);
    expect(refused.status()).toBe(409);
    expect((await refused.json()).code).toBe("BACKORDERED");
    expect((await cart(request)).itemCount).toBe(0);
  });

  // More than there is: refused when adding, with how many there are.
  test("asking for more than is in stock is refused", async ({ request }) => {
    expected(
      "the own product with 2 in stock: 3 is 409 OUT_OF_STOCK available 2; 2 is 201; quantity 0 or 100 is 400",
    );
    const product = await ownProduct(request, { stock: 2 });
    await signUpCustomer(request, "Stock Customer");

    const tooMany = await addToCart(request, product.id, 3);
    expect(tooMany.status()).toBe(409);
    expect(await tooMany.json()).toMatchObject({
      code: "OUT_OF_STOCK",
      available: 2,
    });
    expect((await addToCart(request, product.id, 2)).status()).toBe(201);
    expect((await addToCart(request, product.id, 0)).status()).toBe(400);
    expect((await addToCart(request, product.id, 100)).status()).toBe(400);
  });

  // Nothing in the cart: nothing to pay.
  test("checking out an empty cart is refused", async ({ request }) => {
    expected("409 CART_EMPTY and the balance unchanged");
    await signUpCustomer(request, "Empty Cart Customer");
    const [checking] = (await moneyAccounts(request)).accounts;
    const refused = await checkout(request, checking.id, 1);
    expect(refused.status()).toBe(409);
    expect((await refused.json()).code).toBe("CART_EMPTY");
    expect(await balanceOf(request, checking.id)).toBe(checking.balanceCents);
  });

  // Not enough in the account: the whole checkout rolls back.
  test("not enough money: nothing is charged and nothing leaves the shelf", async ({
    request,
  }) => {
    expected(
      "a cart of the own product worth more than Checking holds: 409 INSUFFICIENT_FUNDS; balance, stock and cart unchanged",
    );
    await signUpCustomer(request, "Short Customer");
    const [checking] = (await moneyAccounts(request)).accounts;
    // Just enough of a $745 product to cost more than the account holds, and
    // exactly that many in stock.
    const listPriceCents = 74_500;
    const quantity = Math.floor(checking.balanceCents / listPriceCents) + 1;
    fact("quantity", quantity);
    expect(quantity).toBeLessThanOrEqual(99);
    const product = await ownProduct(request, {
      stock: quantity,
      listPriceCents,
    });
    await addToCart(request, product.id, quantity);
    const { totalCents } = await cart(request);
    expect(totalCents).toBeGreaterThan(checking.balanceCents);

    const refused = await checkout(request, checking.id, totalCents);
    expect(refused.status()).toBe(409);
    expect((await refused.json()).code).toBe("INSUFFICIENT_FUNDS");
    expect(await balanceOf(request, checking.id)).toBe(checking.balanceCents);
    expect((await shopProduct(request, product.id)).product.stock).toBe(
      quantity,
    );
    expect((await cart(request)).itemCount).toBe(quantity);
  });

  // Spending in the shop earns the next tier: 2% off from $1,000.
  test("after $1,000 in the shop the next cart is 2% off", async ({
    request,
  }) => {
    expected(
      "4 x a $310 product of the test's own ($1,240) earns 200 basis points; 1 x a second one ($325) then costs its price less 2% (rounded down), on the cart, the product page and the order",
    );
    const first = await ownProduct(request, { listPriceCents: 31_000 });
    const second = await ownProduct(request, { listPriceCents: 32_500 });
    await signUpCustomer(request, "Loyal Customer");

    // The first order, at full price.
    const bought = await buy(request, first.id, 4);
    expect(bought.order.discountCents).toBe(0);
    expect(bought.order.totalCents).toBe(4 * first.listPriceCents);

    // The next one, at 2% off.
    const price = second.listPriceCents;
    const discount = Math.floor((price * 200) / 10000);
    const detail = await shopProduct(request, second.id);
    expect(detail.yourPriceCents).toBe(price - discount);
    await addToCart(request, second.id, 1);
    const priced = await cart(request);
    fact("cart", priced);
    expect(priced.discountBasisPoints).toBe(200);
    expect(priced.discountCents).toBe(discount);
    expect(priced.totalCents).toBe(price - discount);
    const paid = await checkout(request, bought.account.id, priced.totalCents);
    expect(paid.status()).toBe(201);
    const { order } = await paid.json();
    expect(order).toMatchObject({
      subtotalCents: price,
      discountBasisPoints: 200,
      discountCents: discount,
      totalCents: price - discount,
    });
  });

  // A retried checkout with the same Idempotency-Key pays once.
  test("the same Idempotency-Key twice pays once and replays the first answer", async ({
    request,
  }) => {
    expected(
      "201, then 200 with Idempotent-Replayed: true and the same order; one order, one payment, stock down by one",
    );
    const bankApi = new BankApi(request);
    const product = await ownProduct(request, { stock: 5 });
    await signUpCustomer(request, "Retry Customer");
    const [checking] = (await moneyAccounts(request)).accounts;
    await addToCart(request, product.id, 1);
    const { totalCents } = await cart(request);
    const key = `shop-retry-${product.id}`;

    const first = await checkout(request, checking.id, totalCents, { key });
    expect(first.status()).toBe(201);
    const second = await checkout(request, checking.id, totalCents, { key });
    expect(second.status()).toBe(200);
    expect(second.headers()["idempotent-replayed"]).toBe("true");
    const a = (await first.json()).order;
    const b = (await second.json()).order;
    fact("orders", [a.number, b.number]);
    expect(b.id).toBe(a.id);

    const mine = await (await bankApi.shop.listMyShopOrders()).json();
    expect(mine.total).toBe(1);
    expect(await balanceOf(request, checking.id)).toBe(
      checking.balanceCents - totalCents,
    );
    expect((await shopProduct(request, product.id)).product.stock).toBe(4);
  });

  // Two customers race for the last one: exactly one gets it.
  test("two checkouts for the last item: one order, the other is out of stock", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "the own product with 1 in stock, two customers pay at once: one 201 and one 409 OUT_OF_STOCK; stock 0",
    );
    const product = await ownProduct(request, { stock: 1 });
    const other = await playwright.request.newContext({ baseURL });
    await signUpCustomer(request, "Racer One");
    await signUpCustomer(other, "Racer Two");
    const [mine] = (await moneyAccounts(request)).accounts;
    const [theirs] = (await moneyAccounts(other)).accounts;
    await addToCart(request, product.id, 1);
    await addToCart(other, product.id, 1);

    const answers = await Promise.all([
      checkout(request, mine.id, product.listPriceCents),
      checkout(other, theirs.id, product.listPriceCents),
    ]);
    const statuses = answers.map((answer) => answer.status()).sort();
    fact("statuses", statuses);
    expect(statuses).toEqual([201, 409]);
    const loser = answers.find((answer) => answer.status() === 409)!;
    expect((await loser.json()).code).toBe("OUT_OF_STOCK");
    expect((await shopProduct(request, product.id)).product.stock).toBe(0);
    await other.dispose();
  });

  // Demo accounts can look but not buy.
  test("a demo account can't put anything in a cart", async ({ request }) => {
    expected("maya@ adding a product of the test's own: 403 DEMO_READ_ONLY");
    const product = await ownProduct(request);
    await signIn(request, DEMO.customer);
    const refused = await addToCart(request, product.id);
    expect(refused.status()).toBe(403);
    expect((await refused.json()).code).toBe("DEMO_READ_ONLY");
  });

  // Every door: the same purchase through GraphQL.
  test("GraphQL buys the same way: cart, checkout, the order and the money", async ({
    request,
  }) => {
    expected(
      "addToCart, cart and checkout through GraphQL: the order PLACED with the test's own product, the balance down by the total, the same order on REST",
    );
    const bankApi = new BankApi(request);
    const product = await ownProduct(request, { stock: 5 });
    await signUpCustomer(request, "GraphQL Shopper");
    const [checking] = (await moneyAccounts(request)).accounts;

    const added = await graphql<{ addToCart: { itemCount: number } }>(
      request,
      "mutation($p: ID!) { addToCart(productId: $p, quantity: 2) { itemCount } }",
      { p: product.id },
    );
    expect(added.data?.addToCart.itemCount).toBe(2);
    const priced = await graphql<{ cart: { totalCents: number } }>(
      request,
      "{ cart { totalCents } }",
    );
    const totalCents = priced.data!.cart.totalCents;
    expect(totalCents).toBe(2 * product.listPriceCents);

    const paid = await graphql<{
      checkout: {
        order: { id: string; status: string; lines: { productId: string }[] };
        account: { balanceCents: number };
      };
    }>(
      request,
      "mutation($a: ID!, $t: Cents!) { checkout(accountId: $a, expectedTotalCents: $t) { order { id status lines { productId } } account { balanceCents } } }",
      { a: checking.id, t: totalCents },
    );
    fact("answer", paid);
    expect(paid.errors).toBeUndefined();
    expect(paid.data!.checkout.order.status).toBe("PLACED");
    expect(paid.data!.checkout.order.lines[0].productId).toBe(product.id);
    expect(paid.data!.checkout.account.balanceCents).toBe(
      checking.balanceCents - totalCents,
    );

    // A wrong total is refused the same way as REST.
    await graphql(
      request,
      "mutation($p: ID!) { addToCart(productId: $p) { itemCount } }",
      { p: product.id },
    );
    const refused = await graphql(
      request,
      "mutation($a: ID!) { checkout(accountId: $a, expectedTotalCents: 100) { order { id } } }",
      { a: checking.id },
    );
    expect(errorCode(refused)).toBe("PRICE_CHANGED");

    const rest = await (await bankApi.shop.listMyShopOrders()).json();
    expect(rest.orders.map((order: ShopOrder) => order.id)).toEqual([
      paid.data!.checkout.order.id,
    ]);
  });

  // The REST docs describe what the shop, the back office, the audit log and
  // the books really answer.
  test("every new answer matches its schema in openapi.json", async ({
    request,
    playwright,
    baseURL,
  }) => {
    expected(
      "products, one product, the cart, a checkout, my orders, one order, the staff list, the audit page and the books all match their OpenAPI schemas",
    );
    const bankApi = new BankApi(request);
    const admin = await playwright.request.newContext({ baseURL });
    const adminApi = new BankApi(admin);
    await signIn(admin, DEMO.admin);
    const product = await ownProduct(request, { stock: 5 });
    await signUpCustomer(request, "Contract Customer");
    const [checking] = (await moneyAccounts(request)).accounts;
    await addToCart(request, product.id, 1);
    const cartBody = await (await bankApi.shop.getCart()).json();
    const paid = await checkout(request, checking.id, cartBody.totalCents);
    const paidBody = await paid.json();

    // Each answer and the schema it must match.
    const cases: [string, unknown][] = [
      [
        "BankShopProductsResponse",
        await (await bankApi.shop.listShopProducts()).json(),
      ],
      [
        "BankShopProductDetail",
        await (await bankApi.shop.getShopProduct(product.id)).json(),
      ],
      ["BankCart", cartBody],
      ["BankCheckoutResponse", paidBody],
      [
        "BankShopOrdersResponse",
        await (await bankApi.shop.listMyShopOrders()).json(),
      ],
      [
        "BankShopOrderResponse",
        await (await bankApi.shop.getMyShopOrder(paidBody.order.id)).json(),
      ],
      [
        "BankShopOrdersResponse",
        await (await adminApi.staff.listStaffShopOrders()).json(),
      ],
      [
        "BankAuditPage",
        await (await adminApi.staff.listAuditLog({ query: "?first=5" })).json(),
      ],
      ["BankBooks", await (await adminApi.staff.checkBooks()).json()],
    ];
    for (const [schema, body] of cases) {
      const result = matches(schema, body);
      fact(schema, result.valid ? "valid" : result.errors);
      expect(result.valid, `${schema}: ${JSON.stringify(result.errors)}`).toBe(
        true,
      );
    }
    await admin.dispose();
  });
});
