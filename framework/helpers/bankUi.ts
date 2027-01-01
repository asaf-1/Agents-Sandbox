// The types of a browser page and of a place on it.
import type { Locator, Page } from "@playwright/test";
// Playwright's expect, and a line in the running test's [RESULT] block.
import { expect, fact } from "../fixtures/resultBlock";
// The demo people, the passwords, and a unique email. None of these calls the
// API: they are plain values.
import { DEMO, DEMO_PASSWORD, PASSWORD, uniqueEmail } from "./bank";
// The page objects of the screens used here, shared with the other tests.
import { AccountMenu } from "../pom/shell/AccountMenu";
import { AdminUsersPage } from "../pom/back-office/AdminUsersPage";
import { LoansPage } from "../pom/money/LoansPage";
import { RequestsPage } from "../pom/money/RequestsPage";
import { LoanRequestsPage } from "../pom/back-office/LoanRequestsPage";
import { SupportPage } from "../pom/you/SupportPage";
import { TicketPage } from "../pom/you/TicketPage";
import { BankPage } from "../pom/money/BankPage";
import { LoginPage } from "../pom/auth/LoginPage";
import { ProfilePage } from "../pom/you/ProfilePage";
import { SignUpPage } from "../pom/auth/SignUpPage";

// Helpers for the UI-only bank specs (md/plans/ui-only-tests-plan.md, Part A).
// Each one does what a person does, through the page: it fills a form, clicks
// and reads the screen. None of them calls the API, so a spec tagged
// @ui-only can use any of them (tests/e2e/infra/ui-only-specs.spec.ts checks
// this file too).

// One of the customer's accounts, as the Bank page shows it.
export interface AccountOnPage {
  id: string;
  name: string;
  number: string;
  balance: string;
}

// Signs up a new customer with the Sign up form, with a unique email and the
// shared test password. The page lands on the profile with its welcome, signed
// in as that customer. Returns the email.
export async function signUpWithForm(
  page: Page,
  fullName: string,
): Promise<string> {
  const profilePage = new ProfilePage(page);
  const signUpPage = new SignUpPage(page);
  const email = uniqueEmail("ui");
  // The form's five fields, then Create account.
  await signUpPage.goto();
  await signUpPage.signUp(fullName, email, PASSWORD);
  // The profile says welcome: the account exists and this page is signed in.
  await expect(
    profilePage.welcome,
    `the new customer ${fullName} is welcomed on the profile`,
  ).toBeVisible();
  fact("customer", email);
  return email;
}

// Signs in with the Log in form. The page lands on the profile, which names
// the email. The password defaults to the one every test customer gets.
export async function signInWithForm(
  page: Page,
  email: string,
  password = PASSWORD,
): Promise<void> {
  const loginPage = new LoginPage(page);
  const profilePage = new ProfilePage(page);
  await loginPage.goto();
  await loginPage.logIn(email, password);
  await expect(
    profilePage.email,
    `the profile shows ${email} signed in`,
  ).toHaveText(email);
  fact("signed in", email);
}

// Logs out from the account menu on the top bar, then checks the menu offers
// Log in again (signed out), and closes it.
export async function logOutWithMenu(page: Page): Promise<void> {
  const accountMenu = new AccountMenu(page);
  await accountMenu.triggerButton.click();
  await accountMenu.logoutMenuItem.click();
  await accountMenu.triggerButton.click();
  await expect(
    accountMenu.loginLink,
    "the menu offers Log in again: signed out",
  ).toBeVisible();
  await page.keyboard.press("Escape");
  fact("logged out", "from the account menu");
}

// Signs in as one of the bank's demo staff with the same Log in form:
// Support (sam@) by default, or Admin (alex@). The Support inbox and the
// restock panel are for these roles, not for the back-office demo staff on
// /app/account.
export async function signInStaffWithForm(
  page: Page,
  email: string = DEMO.support,
): Promise<void> {
  await signInWithForm(page, email, DEMO_PASSWORD);
}

// The signed-in customer's accounts, read from the Bank page's cards in the
// order shown (Checking first, then Savings, for a new customer).
export async function accountsOnPage(page: Page): Promise<AccountOnPage[]> {
  const bankPage = new BankPage(page);
  await bankPage.goto();
  const cards = bankPage.allAccountCards;
  // Wait for the first card, then read every card.
  await expect(cards.first(), "the Bank page shows the accounts").toBeVisible();
  const accounts: AccountOnPage[] = [];
  for (const card of await cards.all()) {
    const testId = (await card.getAttribute("data-testid")) ?? "";
    const id = testId.replace("bank-account-card-", "");
    accounts.push({
      id,
      name: await bankPage.name(id).innerText(),
      number: await bankPage.number(id).innerText(),
      balance: await bankPage.balance(id).innerText(),
    });
  }
  fact(
    "accounts",
    accounts.map((a) => `${a.name} ${a.number} ${a.balance}`),
  );
  return accounts;
}

// Staff, on Bank users: search one customer by email and return their user id,
// read from their row's test id. The page must be signed in as staff.
export async function findOnBankUsers(
  page: Page,
  email: string,
): Promise<string> {
  const adminUsersPage = new AdminUsersPage(page);
  await adminUsersPage.goto();
  await adminUsersPage.searchInput.fill(email);
  const row = adminUsersPage.allRows;
  await expect(row, `Bank users finds one row for ${email}`).toHaveCount(1);
  const id = await idFromTestId(row, "admin-row-");
  fact("userId", id);
  return id;
}

// Money as the pages print it in dollars ("$1,250.50", "-$300.25") back in
// cents, so a test can work out the next balance from the one on screen
// instead of a number written into the test.
export function centsOf(text: string): number {
  const negative = text.trim().startsWith("-");
  const digits = text.replace(/[^0-9.]/g, "");
  const cents = Math.round(Number(digits) * 100);
  if (!Number.isFinite(cents) || digits === "") {
    throw new Error(`"${text}" is not an amount of money`);
  }
  return negative ? -cents : cents;
}

// The id at the end of a row's or link's test id, like "outgoing-row-<id>".
export async function idFromTestId(
  locator: Locator,
  prefix: string,
): Promise<string> {
  const testId = (await locator.getAttribute("data-testid")) ?? "";
  return testId.slice(prefix.length);
}

// --- Flows more than one test file walks, each through the page only ----------

// The customer asks for a loan on the Loans screen and sees it Pending. Returns
// the loan's id.
export async function askForLoan(
  page: Page,
  amount: string,
  purpose: string,
): Promise<string> {
  const loansPage = new LoansPage(page);
  await loansPage.goto();
  await loansPage.amountInput.fill(amount);
  await loansPage.termSelect.selectOption("24");
  await expect(
    loansPage.quoteMonthly,
    "the live quote shows a monthly payment",
  ).toHaveText(/^\$[\d,]+\.\d{2}$/);
  await loansPage.purposeInput.fill(purpose);
  await loansPage.submitButton.click();
  await expect(
    loansPage.sent,
    "the page says the request was sent",
  ).toBeVisible();
  const row = loansPage.allRows;
  await expect(row, "the loan is listed once").toHaveCount(1);
  const id = await idFromTestId(row, "loan-row-");
  await expect(
    loansPage.status(id),
    "a new loan waits as Pending",
  ).toContainText("Pending");
  fact("loanId", id);
  return id;
}

// The demo Admin opens Loan requests and picks Approve or Reject on one loan
// from its menu. The dialog that asks first is left open.
export async function openDecision(
  admin: Page,
  loanId: string,
  action: "approve" | "reject",
): Promise<void> {
  const adminLoanRequestsPage = new LoanRequestsPage(admin);
  await signInStaffWithForm(admin, DEMO.admin);
  await adminLoanRequestsPage.goto();
  await expect(
    adminLoanRequestsPage.row(loanId),
    "the loan waits on Loan requests",
  ).toBeVisible();
  await adminLoanRequestsPage.actionsButton(loanId).click();
  const decision =
    action === "approve"
      ? adminLoanRequestsPage.approveMenuItem(loanId)
      : adminLoanRequestsPage.rejectMenuItem(loanId);
  await decision.click();
}

// The customer asks another account for money on the Requests screen. Returns
// the request's id.
export async function askWithForm(
  page: Page,
  payerNumber: string,
  amount: string,
  memo: string,
): Promise<string> {
  const requestsPage = new RequestsPage(page);
  await requestsPage.goto();
  await requestsPage.fromInput.fill(payerNumber);
  await requestsPage.amountInput.fill(amount);
  await requestsPage.memoInput.fill(memo);
  await requestsPage.submitButton.click();
  await expect(
    requestsPage.sent,
    "the form says the request was sent, with its amount",
  ).toContainText(`$${amount}`);
  // A new customer's "You asked" table holds this one request.
  const row = requestsPage.allOutgoingRows;
  await expect(row, "You asked lists one request").toHaveCount(1);
  const id = await idFromTestId(row, "outgoing-row-");
  fact("requestId", id);
  return id;
}

// The customer opens a ticket on the Support screen and lands on it. Returns
// the ticket's id.
export async function sendTicket(
  page: Page,
  subject: string,
  message: string,
): Promise<string> {
  const supportPage = new SupportPage(page);
  const ticketPage = new TicketPage(page);
  await supportPage.goto();
  await supportPage.subjectInput.fill(subject);
  await supportPage.bodyInput.fill(message);
  await supportPage.submitButton.click();
  await expect(ticketPage.status, "the ticket opens, Open").toHaveText("Open");
  const id = page.url().split("/support/")[1];
  fact("ticketId", id);
  return id;
}
