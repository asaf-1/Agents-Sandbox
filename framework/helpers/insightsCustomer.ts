// A customer on a bank of the test's own, looking at Insights: for the specs
// that start a bank with the Insights service behind a gate.

// The type of a browser.
import type { Browser } from "@playwright/test";
// A line in the running test's [RESULT] block.
import { fact } from "../fixtures/resultBlock";
// The Insights screen.
import { InsightsPage } from "../pom/money/InsightsPage";
// Sign-up, and the customer's accounts.
import { moneyAccounts, signUpCustomer } from "./bank";

// A browser page on that bank, a customer signed up on it, and their two
// accounts. The page's request context shares its cookies.
export async function insightsCustomer(
  browser: Browser,
  baseURL: string,
  fullName: string,
) {
  const context = await browser.newContext({ baseURL });
  const page = await context.newPage();
  await signUpCustomer(page.request, fullName);
  const [checking, savings] = (await moneyAccounts(page.request)).accounts;
  fact("checking", checking.id);
  fact("savings", savings.id);
  return { context, page, insights: new InsightsPage(page), checking, savings };
}
