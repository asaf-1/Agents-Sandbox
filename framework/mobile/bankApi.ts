// The phone tests' own calls to the bank, made from the computer (not the
// phone) to set a test up and to check what the app did: each test signs up
// its own customer here, so no two tests share data and the demo people are
// never changed (the iron rule). The customer's session cookie is kept, so
// later calls act as them. Every call goes into the test's [RESULT] block.

// The test password, a unique email (shared with the website's tests), and
// the result block.
import { PASSWORD, uniqueEmail } from "../helpers/testData";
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
