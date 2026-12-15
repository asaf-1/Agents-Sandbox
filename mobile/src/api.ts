// The app's calls to Sandbox Bank's API: the same /api/bank/* and
// /api/practice addresses the website uses (web/src/bankApi.ts,
// web/src/practiceApi.ts). The bank's session cookie (pb_session) and practice
// mode's cookie (qa_runkey) are kept by the phone between calls, the way a
// browser keeps them.

// The phone's Android version, for the name the app gives itself.
import { Platform } from "react-native";
// This app's version, sent with every call (the bank refuses one too old).
import { APP_VERSION, APP_VERSION_HEADER } from "./version";

// Where the bank is. On the emulator, the phone's 127.0.0.1:4173 is forwarded
// to the computer's bank by `adb reverse` (scripts/mobile/test.js), so the app
// is built once with one address and every test run still gets a bank of its
// own.
export const BANK_URL = "http://127.0.0.1:4173";

// How the app names itself to the bank. The bank's Devices list reads the
// system from it (bank/auth.js describeDevice), so this phone shows as
// "A browser on Android" instead of "an unknown system".
const USER_AGENT = `SandboxBankApp (Android ${Platform.Version})`;

// --- What the bank sends -----------------------------------------------------

// A bank user, as the bank sends it.
export interface BankUser {
  id: string;
  email: string;
  fullName: string;
  role: "customer" | "support" | "admin";
}

// The customer's contact details, from Edit profile.
export interface BankProfile {
  phone: string;
  addressLine: string;
  city: string;
  postalCode: string;
  country: string;
  updatedAt: string;
}

// The customer's choices in Settings: the currency and number style every
// amount is shown in, and the two kinds of email.
export interface BankSettings {
  currency: "USD" | "EUR" | "GBP" | "ILS";
  locale: "en-US" | "en-GB" | "de-DE";
  emailAlerts: boolean;
  statementEmails: boolean;
}

// Who is signed in, with their profile and settings: the answer of sign-in,
// sign-up and /api/bank/me.
export interface BankAccount {
  user: BankUser;
  profile?: BankProfile;
  settings?: BankSettings;
}

// One money account and its balance in cents.
export interface MoneyAccount {
  id: string;
  number: string;
  kind: "checking" | "savings";
  name: string;
  balanceCents: number;
}

// One line in an account's history, with the balance after it.
export interface MoneyTransaction {
  id: string;
  accountId: string;
  kind: string;
  amountCents: number;
  balanceAfterCents: number;
  description: string;
  memo: string;
  createdAt: string;
}

// One page of an account's history.
export interface TransactionsPage {
  transactions: MoneyTransaction[];
  page: number;
  totalPages: number;
  total: number;
}

// A transfer's answer: the account it came from, after it, and whether the
// bank had seen this payment's key before (a replay, not a second payment).
export interface TransferResult {
  transfer: { id: string; amountCents: number; toAccountNumber?: string };
  fromAccount: MoneyAccount;
  replayed: boolean;
}

// One virtual card.
export interface BankCard {
  id: string;
  accountId: string;
  accountName: string;
  accountNumber: string;
  last4: string;
  expires: string;
  status: "active" | "frozen";
  frozenBy: "customer" | "admin" | null;
  limitCents: number;
  spentTodayCents: number;
}

// A card's full number, expiry and code, sent only when asked for.
export interface BankCardDetails {
  number: string;
  expires: string;
  cvv: string;
}

// One notification.
export interface BankNotification {
  id: string;
  kind: string;
  title: string;
  body: string;
  read: boolean;
  createdAt: string;
}

// One planted bug, as the practice page lists it.
export interface PracticeBug {
  flag: string;
  title: string;
  kind: string;
  hint: string;
}

// Practice mode for this phone: the bugs, and which of them are on.
export interface PracticeState {
  bugs: PracticeBug[];
  total: number;
  armed: string[];
}

// A call the bank refused or could not answer, with the bank's own message.
export class BankError extends Error {
  status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = "BankError";
    this.status = status;
  }
}

// --- The test's run key --------------------------------------------------------

// The run key a test gave the app through its link
// (sandboxbank://open?runKey=…). It arms planted bugs for that test only, the
// way ?runKey= does on the website's pages (web/src/useAppFlags.ts). Nobody
// else's app has one.
let runKey: string | null = null;
const runKeyListeners = new Set<(key: string | null) => void>();

// Keep the run key from a link, and tell the screens that show it.
export function setRunKey(value: string | null): void {
  runKey = value;
  runKeyListeners.forEach((listener) => listener(value));
}

// The run key in use, or null.
export function currentRunKey(): string | null {
  return runKey;
}

// Be told when the run key changes; the answer stops listening.
export function onRunKey(listener: (key: string | null) => void): () => void {
  runKeyListeners.add(listener);
  return () => runKeyListeners.delete(listener);
}

// The address with the run key on it, when there is one (like the website's
// withRunKey() in web/src/bankApi.ts).
function withRunKey(path: string): string {
  if (!runKey) return path;
  const joiner = path.includes("?") ? "&" : "?";
  return `${path}${joiner}runKey=${encodeURIComponent(runKey)}`;
}

// --- An app the bank no longer serves ------------------------------------------

// The bank's two versions when it refuses this app as too old (426
// APP_TOO_OLD, bank/appVersion.js): this app's, and the oldest it serves.
export interface AppTooOld {
  appVersion: string;
  oldestAppVersion: string;
}
const tooOldListeners = new Set<(info: AppTooOld) => void>();

// Be told when the bank refuses this app as too old (App.tsx then shows
// "Update required"); the answer stops listening.
export function onAppTooOld(listener: (info: AppTooOld) => void): () => void {
  tooOldListeners.add(listener);
  return () => tooOldListeners.delete(listener);
}

// --- Every call goes through here ----------------------------------------------

// JSON in and out, the run key on the address, this app's version in
// X-App-Version, and a failed status thrown as a BankError with the bank's
// message. Every area's calls use it (moneyApi.ts, cryptoApi.ts, shopApi.ts,
// supportApi.ts, youApi.ts).
export async function request<T>(
  path: string,
  method: "GET" | "POST" | "PATCH" | "PUT" | "DELETE" = "GET",
  body?: unknown,
  headers: Record<string, string> = {},
): Promise<T> {
  // Send it; the phone keeps and sends the cookies itself.
  let response: Response;
  try {
    response = await fetch(`${BANK_URL}${withRunKey(path)}`, {
      method,
      headers: {
        "content-type": "application/json",
        "user-agent": USER_AGENT,
        [APP_VERSION_HEADER]: APP_VERSION,
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "include",
    });
  } catch {
    // No answer at all: the bank is not running, or the phone can't reach it.
    throw new BankError(0, "Can't reach the bank. Check that it is running.");
  }

  // Read the answer; an empty body is null.
  const text = await response.text();
  const parsed = text ? JSON.parse(text) : null;

  // This app is older than the bank serves: tell App.tsx, which shows
  // "Update required" over everything, then fail the call like any refusal.
  if (response.status === 426 && parsed && parsed.code === "APP_TOO_OLD") {
    const info: AppTooOld = {
      appVersion: String(parsed.appVersion ?? APP_VERSION),
      oldestAppVersion: String(parsed.oldestAppVersion ?? ""),
    };
    tooOldListeners.forEach((listener) => listener(info));
  }

  // A refusal: the bank's own words (a field's message first), or the status.
  if (!response.ok) {
    const fieldMessage =
      parsed && parsed.errors && typeof parsed.errors === "object"
        ? Object.values(parsed.errors as Record<string, string>)[0]
        : null;
    const message =
      fieldMessage ||
      (parsed && (parsed.message || parsed.title)) ||
      `The bank answered ${response.status}.`;
    throw new BankError(response.status, String(message));
  }
  return parsed as T;
}

// --- Signing in and out ----------------------------------------------------------

// Sign in with an email and a password.
export function signIn(email: string, password: string): Promise<BankAccount> {
  return request("/api/bank/login", "POST", { email, password });
}

// Open a new customer account; the answer is the signed-in customer.
export function signUp(input: {
  fullName: string;
  email: string;
  password: string;
  acceptTerms: boolean;
}): Promise<BankAccount> {
  return request("/api/bank/register", "POST", input);
}

// Who is signed in, or null when nobody is (the bank answers 401).
export async function whoAmI(): Promise<BankAccount | null> {
  try {
    return await request<BankAccount>("/api/bank/me");
  } catch (error) {
    if (error instanceof BankError && error.status === 401) return null;
    throw error;
  }
}

// Sign out of this phone.
export function signOut(): Promise<{ message: string }> {
  return request("/api/bank/logout", "POST", {});
}

// --- Money -------------------------------------------------------------------------

// The customer's accounts and their total.
export function listAccounts(): Promise<{
  accounts: MoneyAccount[];
  totalCents: number;
}> {
  return request("/api/bank/accounts");
}

// The latest lines across all the customer's accounts.
export function recentActivity(): Promise<{
  transactions: MoneyTransaction[];
}> {
  return request("/api/bank/activity");
}

// One page of one account's history.
export function listTransactions(
  accountId: string,
  page: number,
): Promise<TransactionsPage> {
  return request(
    `/api/bank/accounts/${encodeURIComponent(accountId)}/transactions?page=${page}`,
  );
}

// Send money to an account number, once per payment key.
export function makeTransfer(
  input: {
    fromAccountId: string;
    toAccountNumber: string;
    amountCents: number;
    memo: string;
  },
  paymentKey: string,
): Promise<TransferResult> {
  return request("/api/bank/transfers", "POST", input, {
    "Idempotency-Key": paymentKey,
  });
}

// --- Cards ---------------------------------------------------------------------------

// The customer's cards.
export function listCards(): Promise<{ cards: BankCard[] }> {
  return request("/api/bank/cards");
}

// Issue a card for an account.
export function createCard(accountId: string): Promise<{ card: BankCard }> {
  return request("/api/bank/cards", "POST", { accountId });
}

// A card's full details.
export function cardDetails(id: string): Promise<BankCardDetails> {
  return request(`/api/bank/cards/${encodeURIComponent(id)}/details`);
}

// Freeze or unfreeze a card.
export function setCardStatus(
  id: string,
  status: "active" | "frozen",
): Promise<{ card: BankCard }> {
  return request(`/api/bank/cards/${encodeURIComponent(id)}`, "PATCH", {
    status,
  });
}

// --- Notifications ---------------------------------------------------------------------

// The customer's notifications, and how many are unread.
export function listNotifications(): Promise<{
  notifications: BankNotification[];
  unread: number;
}> {
  return request("/api/bank/notifications");
}

// Mark one notification as read.
export function markRead(id: string): Promise<unknown> {
  return request(
    `/api/bank/notifications/${encodeURIComponent(id)}/read`,
    "POST",
    {},
  );
}

// Mark every notification as read.
export function markAllRead(): Promise<unknown> {
  return request("/api/bank/notifications/read-all", "POST", {});
}

// --- Practice mode ---------------------------------------------------------------------

// The planted bugs, and which are on for this phone.
export function getPractice(): Promise<PracticeState> {
  return request("/api/practice");
}

// Turn exactly these bugs on, and every other one off.
export function pickPractice(flags: string[]): Promise<{ armed: string[] }> {
  return request("/api/practice", "POST", { flags });
}
