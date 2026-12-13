// The phone tests' own calls to the bank, made from the computer (not the
// phone) to set a test up: each test signs up its own customer here, so no two
// tests share data and the demo people are never changed (the iron rule).
// Every call goes into the test's [RESULT] block.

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

// One call to the bank, recorded in the block; the answer's body as JSON.
async function call<T>(method: "GET" | "POST", route: string, body?: unknown) {
  const url = `${bankUrl()}${route}`;
  const response = await fetch(url, {
    method,
    headers: { "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  recordCall(method, url, String(response.status));
  const text = await response.text();
  return {
    status: response.status,
    body: (text ? JSON.parse(text) : null) as T,
  };
}

// A customer of this test's own.
export type Customer = {
  id: string;
  email: string;
  password: string;
  fullName: string;
};

// Signs up a fresh customer with a unique email, and checks the bank made it.
export async function signUpCustomer(
  fullName = "Mobile Customer",
): Promise<Customer> {
  const email = uniqueEmail("mobile");
  const { status, body } = await call<{ user: { id: string } }>(
    "POST",
    "/api/bank/register",
    { fullName, email, password: PASSWORD, acceptTerms: true },
  );
  if (status !== 201) {
    throw new Error(`sign-up answered ${status}: ${JSON.stringify(body)}`);
  }
  fact("customer", email);
  fact("userId", body.user.id);
  return { id: body.user.id, email, password: PASSWORD, fullName };
}
