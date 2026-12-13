// The app's calls for the money pages beyond transfers: bill pay (payees, a
// payment now, scheduled payments), money requests, loans and Insights. The
// same addresses the website uses (web/src/bankApi.ts).

// The shared call helper.
import { request, type MoneyAccount } from "./api";

// --- Bill pay ------------------------------------------------------------------------

// A saved payee: who to pay, and their reference.
export interface Payee {
  id: string;
  name: string;
  reference: string;
}

// A bill paid now.
export interface BillPayment {
  id: string;
  accountId: string;
  payeeName: string;
  payeeReference: string;
  amountCents: number;
  memo: string;
  createdAt: string;
}

// How often a scheduled payment repeats, and where it stands.
export type RepeatKind = "once" | "weekly" | "monthly";
export type ScheduledStatus = "active" | "done" | "failed" | "cancelled";

// A payment the bank makes on a date, once or again and again.
export interface ScheduledPayment {
  id: string;
  accountName: string;
  payeeName: string;
  amountCents: number;
  memo: string;
  repeat: RepeatKind;
  nextDue: string;
  status: ScheduledStatus;
  runs: number;
  lastResult: "paid" | "failed" | null;
}

// The customer's payees.
export function listPayees(): Promise<{ payees: Payee[] }> {
  return request("/api/bank/payees");
}

// Save a payee.
export function addPayee(input: {
  name: string;
  reference: string;
}): Promise<{ payee: Payee }> {
  return request("/api/bank/payees", "POST", input);
}

// Delete a payee.
export function deletePayee(id: string): Promise<unknown> {
  return request(`/api/bank/payees/${encodeURIComponent(id)}`, "DELETE");
}

// The bills paid so far.
export function listBillPayments(): Promise<{ payments: BillPayment[] }> {
  return request("/api/bank/bill-payments");
}

// Pay a bill now, once per payment key.
export function payBill(
  input: {
    fromAccountId: string;
    payeeId: string;
    amountCents: number;
    memo: string;
  },
  paymentKey: string,
): Promise<{
  payment: BillPayment;
  fromAccount: MoneyAccount;
  replayed: boolean;
}> {
  return request("/api/bank/bill-payments", "POST", input, {
    "Idempotency-Key": paymentKey,
  });
}

// The scheduled payments, and the bank's today.
export function listScheduled(): Promise<{
  payments: ScheduledPayment[];
  today: string;
}> {
  return request("/api/bank/scheduled-payments");
}

// Schedule a payment.
export function schedulePayment(input: {
  fromAccountId: string;
  payeeId: string;
  amountCents: number;
  memo: string;
  repeat: RepeatKind;
  firstDue: string;
}): Promise<{ payment: ScheduledPayment }> {
  return request("/api/bank/scheduled-payments", "POST", input);
}

// Cancel a scheduled payment.
export function cancelScheduled(id: string): Promise<unknown> {
  return request(
    `/api/bank/scheduled-payments/${encodeURIComponent(id)}`,
    "DELETE",
  );
}

// --- Money requests -----------------------------------------------------------------

// A request for money, asked of the customer or asked by them.
export type RequestStatus = "pending" | "paid" | "declined" | "cancelled";
export interface MoneyRequest {
  id: string;
  amountCents: number;
  memo: string;
  status: RequestStatus;
  requesterName: string;
  toAccountNumber: string;
  payerAccountNumber: string;
  createdAt: string;
}

// The requests asked of the customer, and the ones they sent.
export function listRequests(): Promise<{
  incoming: MoneyRequest[];
  outgoing: MoneyRequest[];
}> {
  return request("/api/bank/requests");
}

// Ask another account for money, paid into one of the customer's own.
export function askForMoney(input: {
  toAccountId: string;
  fromAccountNumber: string;
  amountCents: number;
  memo: string;
}): Promise<{ request: MoneyRequest }> {
  return request("/api/bank/requests", "POST", input);
}

// Pay a request from one of the customer's accounts, once per payment key.
export function payRequest(
  id: string,
  fromAccountId: string,
  paymentKey: string,
): Promise<{ request: MoneyRequest; fromAccount: MoneyAccount }> {
  return request(
    `/api/bank/requests/${encodeURIComponent(id)}/pay`,
    "POST",
    { fromAccountId },
    { "Idempotency-Key": paymentKey },
  );
}

// Decline a request asked of the customer, or cancel one they sent.
export function answerRequest(
  id: string,
  action: "decline" | "cancel",
): Promise<{ request: MoneyRequest }> {
  return request(
    `/api/bank/requests/${encodeURIComponent(id)}/${action}`,
    "POST",
    {},
  );
}

// --- Loans ------------------------------------------------------------------------------

// The terms a loan may run for, and the smallest and largest loan.
export const LOAN_TERMS = [12, 24, 36, 60] as const;
export const MIN_LOAN_CENTS = 100_000;
export const MAX_LOAN_CENTS = 100_000_000;

// One month of a loan's schedule.
export interface ScheduleRow {
  month: number;
  paymentCents: number;
  principalCents: number;
  interestCents: number;
  balanceCents: number;
}

// What a loan would cost.
export interface LoanQuote {
  amountCents: number;
  termMonths: number;
  aprBasisPoints: number;
  monthlyPaymentCents: number;
  totalInterestCents: number;
  totalRepaidCents: number;
  schedule: ScheduleRow[];
}

// A loan asked for, and its decision.
export type LoanStatus = "pending" | "approved" | "rejected";
export interface Loan {
  id: string;
  accountNumber: string;
  amountCents: number;
  termMonths: number;
  aprBasisPoints: number;
  monthlyPaymentCents: number;
  purpose: string;
  status: LoanStatus;
  decisionNote: string;
  createdAt: string;
}

// What a loan of this size and term would cost.
export function loanQuote(
  amountCents: number,
  termMonths: number,
): Promise<LoanQuote> {
  return request(
    `/api/bank/loans/quote?amountCents=${amountCents}&termMonths=${termMonths}`,
  );
}

// The customer's loans.
export function listLoans(): Promise<{ loans: Loan[] }> {
  return request("/api/bank/loans");
}

// Ask for a loan into one of the customer's accounts.
export function requestLoan(input: {
  accountId: string;
  amountCents: number;
  termMonths: number;
  purpose: string;
}): Promise<{ loan: Loan }> {
  return request("/api/bank/loans", "POST", input);
}

// --- Insights -------------------------------------------------------------------------------

// One spending type this month and last.
export interface InsightsType {
  type: string;
  label: string;
  thisMonthCents: number;
  lastMonthCents: number;
  changeCents: number;
}

// Where money went.
export interface InsightsPayee {
  name: string;
  type: string;
  spentCents: number;
  payments: number;
}

// The statistics the Insights service worked out.
export interface Insights {
  month: string;
  lastMonth: string;
  types: InsightsType[];
  spentCents: number;
  lastMonthSpentCents: number;
  moneyInCents: number;
  moneyOutCents: number;
  topPayees: InsightsPayee[];
}

// The bank's answer: the statistics, or why there are none, and the accounts.
export interface InsightsResponse {
  available: boolean;
  month: string;
  account: string;
  accounts: { id: string; name: string; number: string }[];
  insights?: Insights;
  reason?: string;
  message?: string;
}

// This month's Insights for every account ("all") or one.
export function getInsights(account: string): Promise<InsightsResponse> {
  return request(`/api/bank/insights?account=${encodeURIComponent(account)}`);
}
