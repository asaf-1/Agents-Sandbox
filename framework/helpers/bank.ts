// Playwright's expect, and the type of a request context (the `request` fixture,
// page.request, or one made with playwright.request.newContext()).
import { expect, type APIRequestContext } from "@playwright/test";
// Adds a line to the running test's [RESULT] block.
import { fact } from "../fixtures/resultBlock";
// The test password, a unique email and a unique run key, used below.
import { PASSWORD, uniqueEmail, uniqueRunKey } from "./testData";
// The bank's API, every call in one place.
import { BankApi } from "../api/BankApi";

// Shared helpers for the Sandbox Bank specs. Every test that changes data
// signs up its own customer with a unique email, so tests never share state
// and the demo accounts are never changed.

// The demo people the server seeds. They are read-only: tests sign in as them
// but never change their data.
export const DEMO = {
  customer: "maya@sandboxbank.test",
  support: "sam@sandboxbank.test",
  admin: "alex@sandboxbank.test",
  locked: "lee@sandboxbank.test",
};
// The demo password.
export const DEMO_PASSWORD = "demo1234";

// The password every new test customer gets, a unique email and a unique run
// key live in testData.ts (no Playwright there, so the phone tests share
// them), and are re-exported here so every import of bank.ts stays the same.
export { PASSWORD, memoFor, uniqueEmail, uniqueRunKey } from "./testData";

// Signs up a fresh customer. Called with page.request, the page's browser is
// signed in as that customer too (they share cookies).
export async function signUpCustomer(
  request: APIRequestContext,
  fullName = "Test Customer",
) {
  // Register with a unique email and the shared test password.
  const email = uniqueEmail("customer");
  const response = await new BankApi(request).people.registerBankAccount({
    data: { fullName, email, password: PASSWORD, acceptTerms: true },
  });
  // The account is created (201); keep the email and the new user's id.
  expect(response.status(), await response.text()).toBe(201);
  const account = await response.json();
  fact("customer", email);
  fact("userId", account.user.id);
  return { email, id: account.user.id as string, account };
}

// Signs in as an existing person. The password defaults to the demo one.
export async function signIn(
  request: APIRequestContext,
  email: string,
  password = DEMO_PASSWORD,
) {
  // Log in; the answer must be 200, and the cookie stays on this context.
  const response = await new BankApi(request).people.bankLogin({
    data: { email, password },
  });
  expect(response.status(), await response.text()).toBe(200);
  fact("signed in", email);
  return response.json();
}

// --- Money (phase 2b) ---------------------------------------------------------

// One of the customer's accounts, as the API returns it.
export interface MoneyAccount {
  id: string;
  number: string;
  kind: "checking" | "savings";
  name: string;
  balanceCents: number;
  createdAt: string;
}

// A new customer opens Checking first, then Savings -- but the money in them is
// drawn from their own id, so no two customers start on the same balance. Read
// the opening balance off the customer's own accounts rather than assuming one.

// Money the way the pages print it, so a test can expect the customer's real
// balance instead of a number written into the test.
export function usd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

// Today's date in UTC, as YYYY-MM-DD.
export function todayUtc(): string {
  return new Date().toISOString().slice(0, 10);
}

// The signed-in customer's accounts and their total.
export async function moneyAccounts(
  request: APIRequestContext,
): Promise<{ accounts: MoneyAccount[]; totalCents: number }> {
  const response = await new BankApi(request).accounts.listMoneyAccounts();
  expect(response.status(), await response.text()).toBe(200);
  return response.json();
}

// The balance of one account, in cents, read fresh from the API.
export async function balanceOf(
  request: APIRequestContext,
  accountId: string,
): Promise<number> {
  const response = await new BankApi(request).accounts.getMoneyAccount(
    accountId,
  );
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()).account.balanceCents;
}

// Puts money into an account (a deposit), and checks it was taken (201).
export async function addFunds(
  request: APIRequestContext,
  accountId: string,
  amountCents: number,
) {
  fact("deposit", `${amountCents} cents into ${accountId}`);
  const response = await new BankApi(request).accounts.addFunds(accountId, {
    data: { amountCents },
  });
  expect(response.status(), await response.text()).toBe(201);
  return response.json();
}

// Sends money between accounts. It returns the answer without checking it, so
// a test can expect a refusal too. An Idempotency-Key and a runKey (which arms
// a planted bug for this test only) are optional.
export function sendMoney(
  request: APIRequestContext,
  data: {
    fromAccountId: string;
    toAccountNumber: string;
    amountCents: number;
    memo?: string;
  },
  options: { key?: string; runKey?: string } = {},
) {
  fact(
    "transfer",
    `${data.amountCents} cents from ${data.fromAccountId} to ${data.toAccountNumber}`,
  );
  fact("runKey", options.runKey);
  // The runKey travels in the query string; the key in a header.
  const query = options.runKey
    ? `?runKey=${encodeURIComponent(options.runKey)}`
    : "";
  return new BankApi(request).accounts.makeTransfer({
    query: query,
    data,
    headers: options.key ? { "Idempotency-Key": options.key } : {},
  });
}

// --- Bill pay and loans (phase 2b-2) ------------------------------------------

// Saves a payee for the signed-in customer and returns it (id and name).
export async function addPayee(
  request: APIRequestContext,
  name = "City Power",
  reference = "ACC-100234",
) {
  fact("payee", `${name} (${reference})`);
  const response = await new BankApi(request).bills.addPayee({
    data: { name, reference },
  });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()).payee as { id: string; name: string };
}

// Asks for a loan into one account. It waits for a decision (status pending).
export async function requestLoan(
  request: APIRequestContext,
  accountId: string,
  amountCents = 1_200_000,
  termMonths = 12,
  purpose = "Kitchen",
) {
  fact(
    "loan ask",
    `${amountCents} cents over ${termMonths} months into ${accountId}`,
  );
  const response = await new BankApi(request).loans.requestLoan({
    data: { accountId, amountCents, termMonths, purpose },
  });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()).loan as { id: string; status: string };
}

// --- GraphQL (phase 2d) ---------------------------------------------------------

// One error in a GraphQL answer.
export interface GraphqlError {
  message: string;
  path?: (string | number)[];
  extensions?: { code?: string; stacktrace?: string[] };
}

// A GraphQL answer: the data, the errors, or both.
export interface GraphqlAnswer<T> {
  data?: T;
  errors?: GraphqlError[];
}

// A GraphQL answer is always HTTP 200: what went wrong is in `errors`. Every
// call asserts that, so a test that expects an error still reads the body.
export async function graphql<T = Record<string, unknown>>(
  request: APIRequestContext,
  query: string,
  variables?: Record<string, unknown>,
  runKey?: string,
): Promise<GraphqlAnswer<T>> {
  // The query itself, as one short line, so the block says which call it was.
  fact("graphql", query);
  // A runKey arms a planted bug for this call only.
  const response = await new BankApi(request).graphql.bankGraphql({
    query: runKeyQuery(runKey),
    data: { query, variables },
  });
  expect(response.status(), await response.text()).toBe(200);
  return response.json();
}

// The code of the first error, or undefined when nothing went wrong.
export function errorCode(answer: GraphqlAnswer<unknown>): string | undefined {
  return answer.errors?.[0]?.extensions?.code;
}

// --- The gear shop and its back office ("a more real back end") --------------

// Stock is shared by everyone, so every shop test owns one product (its own
// sku) and sets that product's stock first, as an Admin. No two tests touch the
// same product, and the suite stays safe to run in parallel.

// A shop order as the API returns it (the fields the tests read).
export interface ShopOrder {
  id: string;
  number: string;
  status: string;
  nextStatus: string | null;
  userId: string;
  accountId: string;
  accountNumber: string;
  itemCount: number;
  subtotalCents: number;
  discountBasisPoints: number;
  discountCents: number;
  totalCents: number;
  refundedCents: number;
  lines?: { productId: string; quantity: number; unitPriceCents: number }[];
  events?: { status: string; actorName: string | null }[];
}

// The query string that arms a planted bug for this call only, or nothing.
function runKeyQuery(runKey?: string): string {
  return runKey ? `?runKey=${encodeURIComponent(runKey)}` : "";
}

// As an Admin: sets how many of a product are in stock (checked 200).
export async function setStock(
  admin: APIRequestContext,
  productId: string,
  stock: number,
) {
  fact("stock", `${productId} set to ${stock}`);
  const response = await new BankApi(admin).staff.restockProduct(productId, {
    data: { stock },
  });
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()).product as {
    stock: number;
    listPriceCents: number;
  };
}

// A product of the test's own, made through the test hook
// POST /api/bank/test/products, so no two tests (and no two copies or runs
// of one test) ever buy, restock or refund the same thing: the iron rule. It
// is never in the catalogue lists; its page is /app/products/<id>. The
// shop's own 48 (sku-001 to sku-048) are read-only for tests. Defaults: 10 in
// stock, $123.45, Available.
export async function ownProduct(
  request: APIRequestContext,
  options: {
    stock?: number;
    listPriceCents?: number;
    status?: "Available" | "Backordered";
    category?: string;
    name?: string;
  } = {},
) {
  const response = await new BankApi(request).testHooks.createTestProduct({
    data: { runKey: uniqueRunKey("product"), ...options },
  });
  expect(response.status(), await response.text()).toBe(201);
  const { product } = (await response.json()) as {
    product: {
      id: string;
      name: string;
      category: string;
      listPriceCents: number;
      stock: number;
      status: string;
    };
  };
  fact("own product", `${product.id}, ${product.stock} in stock`);
  return product;
}

// A product's list price and stock, read from the bank's shop API.
export async function shopProduct(
  request: APIRequestContext,
  productId: string,
) {
  const response = await new BankApi(request).shop.getShopProduct(productId);
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()) as {
    product: {
      id: string;
      listPriceCents: number;
      stock: number;
      status: string;
    };
    yourPriceCents?: number;
    inCart?: number;
  };
}

// Puts a product in the cart. It returns the answer without checking it, so a
// test can expect a refusal too.
export function addToCart(
  request: APIRequestContext,
  productId: string,
  quantity = 1,
  runKey?: string,
) {
  fact("add to cart", `${quantity} x ${productId}`);
  return new BankApi(request).shop.addToCart({
    query: runKeyQuery(runKey),
    data: { productId, quantity },
  });
}

// The signed-in customer's cart (checked 200).
export async function cart(request: APIRequestContext) {
  const response = await new BankApi(request).shop.getCart();
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()) as {
    lines: { productId: string; quantity: number; buyable: boolean }[];
    itemCount: number;
    subtotalCents: number;
    discountBasisPoints: number;
    discountCents: number;
    totalCents: number;
  };
}

// Pays for the cart. It returns the answer without checking it; an
// Idempotency-Key and a runKey are optional.
export function checkout(
  request: APIRequestContext,
  accountId: string,
  expectedTotalCents: number,
  options: { key?: string; runKey?: string } = {},
) {
  fact("checkout", `${expectedTotalCents} cents from ${accountId}`);
  return new BankApi(request).shop.checkout({
    query: runKeyQuery(options.runKey),
    data: { accountId, expectedTotalCents },
    headers: options.key ? { "Idempotency-Key": options.key } : {},
  });
}

// Buys a product outright: into the cart, then paid at the cart's own total
// from the customer's first account (checked 201). Returns the order and the
// account it was paid from.
export async function buy(
  request: APIRequestContext,
  productId: string,
  quantity = 1,
) {
  const added = await addToCart(request, productId, quantity);
  expect(added.status(), await added.text()).toBe(201);
  const { totalCents } = await cart(request);
  const [account] = (await moneyAccounts(request)).accounts;
  const paid = await checkout(request, account.id, totalCents);
  expect(paid.status(), await paid.text()).toBe(201);
  const { order } = (await paid.json()) as { order: ShopOrder };
  fact("order", `${order.number} (${order.id}), ${order.totalCents} cents`);
  return { order, account };
}

// As staff: moves an order to a step. It returns the answer without checking
// it.
export function moveOrder(
  staff: APIRequestContext,
  orderId: string,
  status: string,
  runKey?: string,
) {
  fact("move order", `${orderId} to ${status}`);
  return new BankApi(staff).staff.moveShopOrder(orderId, {
    query: runKeyQuery(runKey),
    data: { status },
  });
}

// As staff: refunds an order. It returns the answer without checking it.
export function refundOrder(
  staff: APIRequestContext,
  orderId: string,
  options: { key?: string; runKey?: string } = {},
) {
  fact("refund", orderId);
  return new BankApi(staff).staff.refundShopOrder(orderId, {
    query: runKeyQuery(options.runKey),
    data: {},
    headers: options.key ? { "Idempotency-Key": options.key } : {},
  });
}

// The signed-in customer's history rows for one account (the newest page).
export async function historyOf(request: APIRequestContext, accountId: string) {
  const response = await new BankApi(request).accounts.listTransactions(
    accountId,
    { query: "?pageSize=100" },
  );
  expect(response.status(), await response.text()).toBe(200);
  return (await response.json()).transactions as {
    kind: string;
    amountCents: number;
    description: string;
  }[];
}

// Buys a coin from the customer's first account at the bank's own price, so a
// test starts with a coin held, a trade and a notification. $500 by default.
export async function buyCoin(
  request: APIRequestContext,
  symbol = "BTC",
  spendCents = 50_000,
) {
  const [account] = (await moneyAccounts(request)).accounts;
  const priced = await new BankApi(request).exchange.quoteTrade({
    data: { symbol, side: "buy", spendCents },
  });
  expect(priced.ok(), await priced.text()).toBe(true);
  const quote = (await priced.json()) as { id: string };
  const bought = await new BankApi(request).exchange.makeTrade({
    data: { quoteId: quote.id, accountId: account.id },
  });
  expect(bought.ok(), await bought.text()).toBe(true);
  fact("bought", `${spendCents} cents of ${symbol}`);
}

// Opens a support ticket for the signed-in customer and returns it.
export async function openTicket(
  request: APIRequestContext,
  subject: string,
  body = "Could somebody look at this?",
) {
  const response = await new BankApi(request).support.openTicket({
    data: { subject, body },
  });
  expect(response.status(), await response.text()).toBe(201);
  const { ticket } = (await response.json()) as { ticket: { id: string } };
  fact("ticketId", ticket.id);
  return ticket;
}

// Signs up a customer and buys $5,000 of one coin, so they have coin to send or
// to swap.
export async function signUpWithCoin(
  request: APIRequestContext,
  fullName: string,
  symbol = "BTC",
) {
  const customer = await signUpCustomer(request, fullName);
  await buyCoin(request, symbol, 500_000);
  return customer;
}

// Signs the demo staff in to the back office (/app/orders, /app/users), which
// has a sign-in of its own.
export async function signInBackOffice(
  request: APIRequestContext,
  email: string,
) {
  const response = await new BankApi(request).site.backOfficeLogin({
    data: { email, password: DEMO_PASSWORD },
  });
  expect(response.status(), `${email} signs in`).toBe(200);
  fact("signed in", email);
}

// What practice mode says is on, and every fault it can turn on.
export async function practice(request: APIRequestContext) {
  const response = await new BankApi(request).practice.getPractice();
  expect(response.status(), await response.text()).toBe(200);
  return response.json();
}
