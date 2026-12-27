// Insights on the bank's side (md/plans/insights-service-plan.md, Part 2): the
// bank checks who is asking, reads that customer's own history for this month
// and the one before, and asks the Insights service (services/insights) to
// count it. The service never sees a session or the database; the bank never
// counts. If the service is not set up, slow or down, the bank still answers,
// with { available: false } and the reason, and nothing else in the bank
// depends on it.
//
// On Render the bank counts by itself, with the service's own counting file
// (INSIGHTS_BUILT_IN, render.yaml): a free service there falls asleep after 15
// minutes, and customers met "Insights isn't available right now" (Asaf,
// 2026-12-27). Everywhere else the service runs beside the bank and is asked
// as before.

// The history rows.
const money = require("./money");

// How long the bank waits for the service. One that sleeps can take a minute to
// wake: the page says to try again rather than hold the customer for that long.
const TIMEOUT_MS = 2_000;

// The most rows one call may carry. The service refuses more
// (services/insights/insights.js, MAX_ROWS); the spec checks the two agree.
const MAX_ROWS = 20_000;

// The planted faults that live in the service (services/insights/insights.js,
// FAULTS). The service holds no run keys, so the bank sends the ones armed
// for this caller with each call; with none armed it sends none.
const SERVICE_FAULTS = [
  "insightsOpeningCounted",
  "insightsOwnTransferCounted",
  "insightsRefundAsSpend",
];

// Why Insights can't answer, in the words the page shows.
const REASONS = {
  NOT_SET_UP: "Insights isn't set up on this server.",
  TIMED_OUT: "Insights is waking up or slow to answer. Try again in a minute.",
  UNREACHABLE: "Insights can't be reached right now. Try again in a minute.",
  SERVICE_ERROR: "Insights had a problem. Try again in a minute.",
  TOO_MUCH_HISTORY:
    "There is too much history in these two months to count. Pick one account.",
};

// The service's address and secret, read on every call so a test's own server
// can set them. Both are needed; the address loses a trailing slash.
function settings(env = process.env) {
  const url = String(env.INSIGHTS_URL || "")
    .trim()
    .replace(/\/+$/, "");
  const secret = String(env.INSIGHTS_SECRET || "");
  return url && secret ? { url, secret } : null;
}

// Whether the bank counts by itself instead of asking the service. Only the
// word "true" turns it on; the service's address and secret are then not used.
function builtIn(env = process.env) {
  return String(env.INSIGHTS_BUILT_IN || "").trim() === "true";
}

// This month and the one before, in UTC: "2026-12", and the instants the rows
// are read between (the first of last month, the first of next month).
function period(now = new Date()) {
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  return {
    month: new Date(Date.UTC(year, month, 1)).toISOString().slice(0, 7),
    fromIso: new Date(Date.UTC(year, month - 1, 1)).toISOString(),
    toIso: new Date(Date.UTC(year, month + 1, 1)).toISOString(),
  };
}

// A history row as the service reads it: only what it counts, never a memo.
function forService(row) {
  return {
    accountId: row.accountId,
    kind: row.kind,
    amountCents: row.amountCents,
    createdAt: row.createdAt,
    transferId: row.transferId,
    counterparty: row.counterparty,
    description: row.description,
  };
}

// An account as the page's switch lists it.
function choice(account) {
  return {
    id: account.id,
    name: account.name,
    number: account.number,
    kind: account.kind,
  };
}

// The answer when the service can't give one.
function unavailable(base, reason) {
  return { ...base, available: false, reason, message: REASONS[reason] };
}

// Asks the service, with the secret and the time limit. Resolves with the
// statistics, or with the reason there are none.
async function ask(config, body, fetchImpl) {
  let response;
  try {
    response = await fetchImpl(`${config.url}/v1/insights`, {
      method: "POST",
      headers: {
        authorization: `Bearer ${config.secret}`,
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (error) {
    const timedOut =
      error && (error.name === "TimeoutError" || error.name === "AbortError");
    return { reason: timedOut ? "TIMED_OUT" : "UNREACHABLE" };
  }
  try {
    const answer = await response.json();
    if (!response.ok || !answer || !Array.isArray(answer.types)) {
      return { reason: "SERVICE_ERROR" };
    }
    return { insights: answer };
  } catch {
    return { reason: "SERVICE_ERROR" };
  }
}

// Counts here, with the very file the service runs (services/insights/
// insights.js), so the figures can't differ. The body goes through JSON first,
// as it would on its way to the service. The file is loaded only when the
// setting asks for it; without it the page says so and the bank carries on.
function countHere(body) {
  try {
    const { insights } = require("../services/insights/insights");
    return { insights: insights(JSON.parse(JSON.stringify(body))) };
  } catch (error) {
    console.error("bank: Insights could not be counted here:", error.message);
    return { reason: "SERVICE_ERROR" };
  }
}

// Not one of the customer's accounts.
class AccountNotFoundError extends Error {}

// The statistics for a customer: all their accounts ("all") or one by id.
//
//   { available, month, account, accounts, insights }      when it answered
//   { available, month, account, accounts, reason, message } when it couldn't
//
// `accounts` is always the customer's own list, for the page's switch.
async function insightsFor(
  db,
  user,
  account = "all",
  { env = process.env, fetchImpl = fetch, now = new Date(), flags = {} } = {},
) {
  const { month, fromIso, toIso } = period(now);
  const owned = await money.listAccounts(db, user.id);
  // The accounts counted: every one, or the one asked for if it is theirs.
  let scope = owned;
  if (account !== "all") {
    scope = owned.filter((a) => a.id === account);
    // INTENTIONAL DEFECT (insightsAccountIdor, REPORT): with the flag armed an
    // id that is not the caller's is looked up anyway, so another customer's
    // account is counted. The switch below still lists only the caller's own.
    if (
      scope.length === 0 &&
      flags.insightsAccountIdor &&
      money.UUID.test(account)
    ) {
      const anyones = await money.findAccountById(db, account);
      scope = anyones ? [anyones] : [];
    }
    if (scope.length === 0) {
      throw new AccountNotFoundError("not one of the customer's accounts");
    }
  }
  const base = { month, account, accounts: owned.map(choice) };

  const here = builtIn(env);
  const config = here ? null : settings(env);
  if (!here && !config) return unavailable(base, "NOT_SET_UP");

  // The rows of both months, from every account in scope.
  const rows = [];
  for (const a of scope) {
    const history = await money.statementTransactions(db, a.id, {
      fromIso,
      toIso,
    });
    rows.push(...history.map(forService));
  }
  if (rows.length > MAX_ROWS) return unavailable(base, "TOO_MUCH_HISTORY");

  // The service's own faults armed for this caller, if any.
  const faults = SERVICE_FAULTS.filter((name) => flags[name] === true);
  const body = {
    month,
    transactions: rows,
    ...(faults.length > 0 ? { faults } : {}),
  };
  const result = here ? countHere(body) : await ask(config, body, fetchImpl);
  if (!result.insights) return unavailable(base, result.reason);
  return { ...base, available: true, insights: result.insights };
}

module.exports = {
  AccountNotFoundError,
  MAX_ROWS,
  REASONS,
  SERVICE_FAULTS,
  TIMEOUT_MS,
  builtIn,
  insightsFor,
  period,
  settings,
};
