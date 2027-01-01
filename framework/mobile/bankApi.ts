// The phone tests' own calls to the bank, made from the computer (not the
// phone) to set a test up and to check what the app did: each test signs up
// its own customer here, so no two tests share data and the demo people are
// never changed (the iron rule). The customer's session cookie is kept, so
// later calls act as them. Every call goes into the test's [RESULT] block.

// The test password, a unique email and run key (shared with the website's
// tests), and the result block.
import { PASSWORD, uniqueEmail, uniqueRunKey } from "../helpers/testData";
import { fact, recordCall } from "./resultBlock";

// The bank this run started (framework/mobile/wdio.conf.ts sets it).
function bankUrl(): string {
  const url = process.env.MOBILE_BANK_URL;
  if (!url)
    throw new Error("MOBILE_BANK_URL is not set: run npm run test:mobile");
  return url;
}

// One call to the bank, as a customer when their cookie is given, recorded in
// the block; the status, the answer's body as JSON, and any cookie it set.
async function call<T>(
  method: "GET" | "POST" | "PATCH",
  route: string,
  options: { body?: unknown; cookie?: string; runKey?: string } = {},
) {
  const joiner = route.includes("?") ? "&" : "?";
  const url = `${bankUrl()}${route}${
    options.runKey
      ? `${joiner}runKey=${encodeURIComponent(options.runKey)}`
      : ""
  }`;
  const response = await fetch(url, {
    method,
    headers: {
      "content-type": "application/json",
      ...(options.cookie ? { cookie: options.cookie } : {}),
    },
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  recordCall(method, url, String(response.status));
  const text = await response.text();
  // The session cookie, "pb_session=…", without its settings.
  const cookie = response.headers
    .getSetCookie()
    .map((line) => line.split(";")[0])
    .find((pair) => pair.startsWith("pb_session="));
  return {
    status: response.status,
    body: (text ? JSON.parse(text) : null) as T,
    cookie,
  };
}

// The same call, which must answer `expected`; its body.
async function must<T>(
  expected: number,
  method: "GET" | "POST" | "PATCH",
  route: string,
  options: { body?: unknown; cookie?: string; runKey?: string } = {},
): Promise<T> {
  const answer = await call<T>(method, route, options);
  if (answer.status !== expected) {
    throw new Error(
      `${method} ${route} answered ${answer.status}, not ${expected}: ${JSON.stringify(answer.body)}`,
    );
  }
  return answer.body;
}

// A customer of this test's own, with their session cookie.
export type Customer = {
  id: string;
  email: string;
  password: string;
  fullName: string;
  cookie: string;
};

// Signs up a fresh customer with a unique email, and checks the bank made it.
export async function signUpCustomer(
  fullName = "Mobile Customer",
): Promise<Customer> {
  const email = uniqueEmail("mobile");
  const answer = await call<{ user: { id: string } }>(
    "POST",
    "/api/bank/register",
    { body: { fullName, email, password: PASSWORD, acceptTerms: true } },
  );
  if (answer.status !== 201 || !answer.cookie) {
    throw new Error(
      `sign-up answered ${answer.status}: ${JSON.stringify(answer.body)}`,
    );
  }
  fact("customer", email);
  fact("userId", answer.body.user.id);
  return {
    id: answer.body.user.id,
    email,
    password: PASSWORD,
    fullName,
    cookie: answer.cookie,
  };
}

// What the bank says to a sign-in with this password: its status and its
// own message (a test compares the app's words with the bank's).
export async function signInAnswer(
  email: string,
  password: string,
): Promise<{ status: number; message: string }> {
  const answer = await call<{ message?: string }>("POST", "/api/bank/login", {
    body: { email, password },
  });
  return { status: answer.status, message: answer.body?.message ?? "" };
}

// Signs in a customer the phone made, from the computer, so a test can ask the
// bank for their accounts.
export async function signInCustomer(
  email: string,
  password: string,
): Promise<Customer> {
  const answer = await call<{ user: { id: string; fullName: string } }>(
    "POST",
    "/api/bank/login",
    { body: { email, password } },
  );
  if (answer.status !== 200 || !answer.cookie) {
    throw new Error(`the bank did not sign ${email} in: ${answer.status}`);
  }
  const { id, fullName } = answer.body.user;
  return { id, email, password, fullName, cookie: answer.cookie };
}

// The bank's reason for refusing this sign-up: the first field's message, or its
// own sentence, which is what the app shows. It must be refused.
export async function signUpRefusal(
  form: Record<string, unknown>,
): Promise<string> {
  const answer = await call<{
    message?: string;
    errors?: Record<string, string>;
  }>("POST", "/api/bank/register", { body: form });
  if (answer.status < 400) {
    throw new Error("the bank took a sign-up it should refuse");
  }
  const reason =
    Object.values(answer.body.errors ?? {})[0] ?? answer.body.message ?? "";
  fact("the bank's reason", `${answer.status} ${reason}`);
  return reason;
}

// One of a customer's money accounts.
export type MoneyAccount = {
  id: string;
  number: string;
  kind: "checking" | "savings";
  name: string;
  balanceCents: number;
};

// The customer's accounts (Checking first, then Savings) and their total.
export function accountsOf(
  customer: Customer,
): Promise<{ accounts: MoneyAccount[]; totalCents: number }> {
  return must(200, "GET", "/api/bank/accounts", { cookie: customer.cookie });
}

// Money paid into one of the customer's accounts.
export async function deposit(
  customer: Customer,
  accountId: string,
  amountCents: number,
): Promise<void> {
  await must(201, "POST", `/api/bank/accounts/${accountId}/deposits`, {
    cookie: customer.cookie,
    body: { amountCents },
  });
}

// One line of an account's history.
export type HistoryLine = { id: string; kind: string; amountCents: number };

// The account's whole history as the bank has it, newest first.
export async function historyOf(
  customer: Customer,
  accountId: string,
): Promise<HistoryLine[]> {
  const body = await must<{ transactions: HistoryLine[] }>(
    200,
    "GET",
    `/api/bank/accounts/${accountId}/transactions?pageSize=100`,
    { cookie: customer.cookie },
  );
  return body.transactions;
}

// Money the way the app shows it for a new customer (US dollars, the default
// in Settings), so a test expects the bank's real number, not one it wrote.
export function usd(cents: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }).format(cents / 100);
}

// Money sent from one of the customer's accounts to an account number.
export async function sendMoney(
  customer: Customer,
  data: { fromAccountId: string; toAccountNumber: string; amountCents: number },
): Promise<void> {
  await must(201, "POST", "/api/bank/transfers", {
    cookie: customer.cookie,
    body: { ...data, memo: "" },
  });
}

// One of the customer's cards.
export type Card = { id: string; status: string; last4: string };

// A new card for one of the customer's accounts.
export async function issueCard(
  customer: Customer,
  accountId: string,
): Promise<Card> {
  const body = await must<{ card: Card }>(201, "POST", "/api/bank/cards", {
    cookie: customer.cookie,
    body: { accountId },
  });
  fact("card", body.card.id);
  return body.card;
}

// The customer's cards, as the bank has them now.
export async function cardsOf(customer: Customer): Promise<Card[]> {
  const body = await must<{ cards: Card[] }>(200, "GET", "/api/bank/cards", {
    cookie: customer.cookie,
  });
  return body.cards;
}

// How many of the customer's notifications the bank counts as unread, with a
// run key when a test armed a planted bug for it.
export async function unreadCount(
  customer: Customer,
  runKey?: string,
): Promise<number> {
  const body = await must<{ unread: number }>(
    200,
    "GET",
    "/api/bank/notifications",
    { cookie: customer.cookie, runKey },
  );
  return body.unread;
}

// The coins the bank trades now (the first one is first on the markets list).
export async function coinSymbols(customer: Customer): Promise<string[]> {
  const body = await must<{ coins: { symbol: string }[] }>(
    200,
    "GET",
    "/api/bank/market",
    { cookie: customer.cookie },
  );
  return body.coins.map((coin) => coin.symbol);
}

// How much of a coin the customer holds, as the bank shows it ("0.0012"), or
// null when none.
export async function heldQuantity(
  customer: Customer,
  symbol: string,
): Promise<string | null> {
  const body = await must<{
    positions: { symbol: string; quantity: string }[];
  }>(200, "GET", "/api/bank/portfolio", { cookie: customer.cookie });
  return body.positions.find((p) => p.symbol === symbol)?.quantity ?? null;
}

// Arms exactly these planted bugs for this run key, and nobody else.
export async function armBugs(runKey: string, flags: string[]): Promise<void> {
  fact("armed", flags.join(", "));
  await must(200, "POST", "/api/practice", { runKey, body: { flags } });
}

// --- What a screen shows, made from the computer --------------------------------

// Somebody the customer can pay, and the customer's payees now.
export type Payee = { id: string; name: string; reference: string };
export async function addPayee(
  customer: Customer,
  name = "City Water",
): Promise<Payee> {
  const body = await must<{ payee: Payee }>(201, "POST", "/api/bank/payees", {
    cookie: customer.cookie,
    body: { name, reference: "WATER-100234" },
  });
  return body.payee;
}
export async function payeesOf(customer: Customer): Promise<Payee[]> {
  const body = await must<{ payees: Payee[] }>(200, "GET", "/api/bank/payees", {
    cookie: customer.cookie,
  });
  return body.payees;
}

// The customer's scheduled payments, as the bank has them now.
export async function scheduledOf(
  customer: Customer,
): Promise<{ id: string; status: string; repeat: string }[]> {
  const body = await must<{
    payments: { id: string; status: string; repeat: string }[];
  }>(200, "GET", "/api/bank/scheduled-payments", { cookie: customer.cookie });
  return body.payments;
}

// One request for money. The asker asks the payer, paid into the asker's first
// account; and the requests a customer was asked (incoming) or made (outgoing).
export type MoneyRequest = { id: string; status: string; amountCents: number };
export async function askForMoney(
  asker: Customer,
  payerAccountNumber: string,
  amountCents: number,
): Promise<MoneyRequest> {
  const [into] = (await accountsOf(asker)).accounts;
  const body = await must<{ request: MoneyRequest }>(
    201,
    "POST",
    "/api/bank/requests",
    {
      cookie: asker.cookie,
      body: {
        toAccountId: into.id,
        fromAccountNumber: payerAccountNumber,
        amountCents,
        memo: "Half of dinner",
      },
    },
  );
  return body.request;
}
export function requestsOf(
  customer: Customer,
): Promise<{ incoming: MoneyRequest[]; outgoing: MoneyRequest[] }> {
  return must(200, "GET", "/api/bank/requests", { cookie: customer.cookie });
}

// The customer's loans, as the bank has them now.
export async function loansOf(
  customer: Customer,
): Promise<{ id: string; status: string; termMonths: number }[]> {
  const body = await must<{
    loans: { id: string; status: string; termMonths: number }[];
  }>(200, "GET", "/api/bank/loans", { cookie: customer.cookie });
  return body.loans;
}

// The kinds of spending Insights shows, in its order.
export async function insightsTypes(customer: Customer): Promise<string[]> {
  const body = await must<{ insights: { types: { type: string }[] } }>(
    200,
    "GET",
    "/api/bank/insights",
    { cookie: customer.cookie },
  );
  return body.insights.types.map((type) => type.type);
}

// Coins bought for the customer with this much money from their first account;
// the trade's id.
export async function buyCoin(
  customer: Customer,
  symbol: string,
  spendCents: number,
): Promise<string> {
  const [account] = (await accountsOf(customer)).accounts;
  const quote = await must<{ id: string }>(
    200,
    "POST",
    "/api/bank/trades/quote",
    {
      cookie: customer.cookie,
      body: { symbol, side: "buy", spendCents },
    },
  );
  const body = await must<{ trade: { id: string } }>(
    201,
    "POST",
    "/api/bank/trades",
    {
      cookie: customer.cookie,
      body: { quoteId: quote.id, accountId: account.id },
    },
  );
  fact("bought", `${usd(spendCents)} of ${symbol}`);
  return body.trade.id;
}

// The customer's address for a coin, where others can send it.
export async function addressOf(
  customer: Customer,
  symbol: string,
): Promise<string> {
  const body = await must<{ wallets: { symbol: string; address: string }[] }>(
    200,
    "GET",
    "/api/bank/wallet",
    { cookie: customer.cookie },
  );
  const wallet = body.wallets.find((w) => w.symbol === symbol);
  if (!wallet) throw new Error(`the bank has no ${symbol} address`);
  return wallet.address;
}

// A product of the test's own (the bank's test hook), so no two tests ever buy
// the same one. It is reached through a cart or an order, never the list.
export type Product = { id: string; name: string; listPriceCents: number };
export async function ownProduct(): Promise<Product> {
  const body = await must<{ product: Product }>(
    201,
    "POST",
    "/api/bank/test/products",
    { body: { runKey: uniqueRunKey("mobile-product"), stock: 10 } },
  );
  fact("own product", body.product.id);
  return body.product;
}

// A product put in the customer's cart; what the cart comes to.
export async function putInCart(
  customer: Customer,
  productId: string,
  quantity = 1,
): Promise<number> {
  const body = await must<{ totalCents: number }>(
    201,
    "POST",
    "/api/bank/shop/cart",
    { cookie: customer.cookie, body: { productId, quantity } },
  );
  return body.totalCents;
}

// An order of the customer's: the product bought and paid for.
export type Order = { id: string; number: string; totalCents: number };
export async function placeOrder(
  customer: Customer,
  productId: string,
): Promise<Order> {
  const [account] = (await accountsOf(customer)).accounts;
  const expectedTotalCents = await putInCart(customer, productId);
  const body = await must<{ order: Order }>(
    201,
    "POST",
    "/api/bank/shop/checkout",
    {
      cookie: customer.cookie,
      body: { accountId: account.id, expectedTotalCents },
    },
  );
  fact("order", body.order.number);
  return body.order;
}

// The shop's products in the order the app lists them, which a test only reads.
export type ShopProduct = {
  id: string;
  name: string;
  stock: number;
  status: string;
};
export async function shopProducts(): Promise<ShopProduct[]> {
  const body = await must<{ products: ShopProduct[] }>(
    200,
    "GET",
    "/api/products",
  );
  return body.products;
}

// A question to support, and the customer's questions now.
export async function openTicket(
  customer: Customer,
  subject: string,
): Promise<{ id: string }> {
  const body = await must<{ ticket: { id: string } }>(
    201,
    "POST",
    "/api/bank/support",
    {
      cookie: customer.cookie,
      body: { subject, body: "Could somebody look at this?" },
    },
  );
  fact("ticket", body.ticket.id);
  return body.ticket;
}
export async function ticketsOf(
  customer: Customer,
): Promise<{ id: string; subject: string }[]> {
  const body = await must<{ tickets: { id: string; subject: string }[] }>(
    200,
    "GET",
    "/api/bank/support",
    { cookie: customer.cookie },
  );
  return body.tickets;
}

// Staff mark a question solved, as they do on the website: the bank takes it from
// staff only. The demo Admin does it; the question is the test's own.
export async function staffSolve(ticketId: string): Promise<void> {
  const admin = await signInCustomer("alex@sandboxbank.test", "demo1234");
  await must(200, "PATCH", `/api/bank/support/${ticketId}`, {
    cookie: admin.cookie,
    body: { status: "solved" },
  });
}

// The customer's notifications, newest first.
export async function notificationsOf(
  customer: Customer,
): Promise<{ id: string; title: string }[]> {
  const body = await must<{ notifications: { id: string; title: string }[] }>(
    200,
    "GET",
    "/api/bank/notifications",
    { cookie: customer.cookie },
  );
  return body.notifications;
}

// The places the customer is signed in. `current` is the one that asks: this
// customer's cookie, made on the computer.
export async function sessionsOf(
  customer: Customer,
): Promise<{ id: string; current: boolean }[]> {
  const body = await must<{ sessions: { id: string; current: boolean }[] }>(
    200,
    "GET",
    "/api/bank/sessions",
    { cookie: customer.cookie },
  );
  return body.sessions;
}

// The planted bugs' names, in the order the app lists them.
export async function bugFlags(): Promise<string[]> {
  const body = await must<{ bugs: { flag: string }[] }>(
    200,
    "GET",
    "/api/practice",
  );
  return body.bugs.map((bug) => bug.flag);
}
