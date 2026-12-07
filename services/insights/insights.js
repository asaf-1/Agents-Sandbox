// Insights: statistics about a customer's own money, worked out from their
// history rows (md/plans/insights-service-plan.md, Part 1).
//
// A pure function, with no server, clock or database: the bank reads the
// rows and sends them; this file only counts. Everything is in whole cents,
// so nothing is ever rounded. The server around it is server.js.

// --- What the bank sends ------------------------------------------------------

// The kinds of history row the bank writes (bank/migrations/014_shop.sql). A
// row of any other kind is skipped and counted, so a kind added later never
// breaks the page.
const KINDS = new Set([
  "opening",
  "deposit",
  "transfer_in",
  "transfer_out",
  "bill_payment",
  "loan_disbursement",
  "crypto_buy",
  "crypto_sell",
  "card_purchase",
  "shop_purchase",
  "shop_refund",
]);

// The spending types, in the order the page shows them, and the kinds that
// make each one. A shop refund lowers Shop; it is not money in.
const TYPES = [
  { type: "bills", label: "Bills", kinds: ["bill_payment"] },
  { type: "shop", label: "Shop", kinds: ["shop_purchase", "shop_refund"] },
  { type: "cards", label: "Cards", kinds: ["card_purchase"] },
  { type: "coins", label: "Coins", kinds: ["crypto_buy"] },
  { type: "transfers", label: "Transfers", kinds: ["transfer_out"] },
];

// The type each spending kind belongs to.
const TYPE_OF_KIND = new Map(
  TYPES.flatMap(({ type, kinds }) => kinds.map((kind) => [kind, type])),
);

// Money that came in. The opening balance is left out: it is where the
// account started, not this month's money.
const MONEY_IN_KINDS = new Set([
  "deposit",
  "transfer_in",
  "loan_disbursement",
  "crypto_sell",
]);

// How many payees the answer lists.
const TOP_PAYEES = 5;

// The most rows one call may carry: two accounts' statements, twice over.
const MAX_ROWS = 20_000;

// "2026-12", a month the bank names.
const MONTH_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/;

// The planted faults that live here (md/plans/insights-service-plan.md, Part
// 7). The service holds no run keys, so it arms none by itself: the bank sends
// the ones armed for its caller in the body ({ faults: [...] }), and only
// behind the secret. Any other name is refused.
const FAULTS = new Set([
  "insightsOpeningCounted",
  "insightsOwnTransferCounted",
  "insightsRefundAsSpend",
]);

// --- Checking the input -------------------------------------------------------

// A problem with what was sent, said in words a developer can act on.
class InvalidInputError extends Error {
  constructor(errors) {
    super("The request body is not a valid insights request.");
    this.errors = errors;
  }
}

// The first and last instant of a month, and of the month before, in UTC:
// [start, end) each.
function monthBounds(month) {
  const [, year, monthNumber] = MONTH_PATTERN.exec(month);
  const y = Number(year);
  const m = Number(monthNumber) - 1;
  return {
    month,
    lastMonth: isoMonth(new Date(Date.UTC(y, m - 1, 1))),
    thisStart: Date.UTC(y, m, 1),
    thisEnd: Date.UTC(y, m + 1, 1),
    lastStart: Date.UTC(y, m - 1, 1),
  };
}

// "2026-11" for any instant in November 2026, in UTC.
function isoMonth(date) {
  return date.toISOString().slice(0, 7);
}

// A string, or the empty string for null and undefined.
function textOf(value) {
  return value === null || value === undefined ? "" : value;
}

// Checks one row and returns it in the shape counted below, or adds what is
// wrong with it to `errors`.
function readRow(row, index, errors) {
  const where = `transactions[${index}]`;
  if (!row || typeof row !== "object" || Array.isArray(row)) {
    errors[where] = "Each transaction must be an object.";
    return null;
  }
  const at =
    typeof row.createdAt === "string" ? Date.parse(row.createdAt) : NaN;
  const problems = [];
  if (typeof row.kind !== "string") problems.push("kind must be a string");
  if (!Number.isSafeInteger(row.amountCents)) {
    problems.push("amountCents must be a whole number of cents");
  }
  if (Number.isNaN(at)) problems.push("createdAt must be an ISO date and time");
  if (typeof row.accountId !== "string" || row.accountId === "") {
    problems.push("accountId must be a string");
  }
  for (const field of ["transferId", "counterparty", "description"]) {
    if (
      row[field] !== undefined &&
      row[field] !== null &&
      typeof row[field] !== "string"
    ) {
      problems.push(`${field} must be a string or null`);
    }
  }
  if (problems.length > 0) {
    errors[where] = `${problems.join("; ")}.`;
    return null;
  }
  return {
    accountId: row.accountId,
    kind: row.kind,
    amountCents: row.amountCents,
    at,
    transferId: textOf(row.transferId),
    counterparty: textOf(row.counterparty),
    description: textOf(row.description),
  };
}

// Checks the whole body: { month, transactions: [...], faults?: [...] }.
function readInput(body) {
  const errors = {};
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new InvalidInputError({ body: "Send a JSON object." });
  }
  if (typeof body.month !== "string" || !MONTH_PATTERN.test(body.month)) {
    errors.month = "Name the month as YYYY-MM, for example 2026-12.";
  }
  if (!Array.isArray(body.transactions)) {
    errors.transactions = "Send the history rows as a list.";
  } else if (body.transactions.length > MAX_ROWS) {
    errors.transactions = `Send at most ${MAX_ROWS} rows.`;
  }
  // The planted faults to arm for this one call: none, or only names on the
  // list above, each once.
  const faults = body.faults === undefined ? [] : body.faults;
  if (
    !Array.isArray(faults) ||
    faults.some((name) => !FAULTS.has(name)) ||
    new Set(faults).size !== faults.length
  ) {
    errors.faults = `Send faults as a list of these names, each once: ${[...FAULTS].join(", ")}.`;
  }
  if (Object.keys(errors).length > 0) {
    throw new InvalidInputError(errors);
  }
  const rows = body.transactions.map((row, index) =>
    readRow(row, index, errors),
  );
  if (Object.keys(errors).length > 0) {
    throw new InvalidInputError(errors);
  }
  return { month: body.month, rows, faults: new Set(faults) };
}

// --- Counting -----------------------------------------------------------------

// The name a payment is listed under in Top payees: the payee for a bill (the
// bank writes "Bill payment to <name>"), the merchant for a card, the account
// number for a transfer, the shop, or the coin.
function payeeOf(row) {
  if (row.kind === "bill_payment") {
    const named = /^Bill payment to (.+)$/.exec(row.description);
    if (named) return named[1];
  }
  return row.counterparty || row.description || "Unknown";
}

// A move between two of the customer's own accounts: both of its rows are in
// what was sent (the same transferId, one out and one in). It isn't spending
// and it isn't money in, so both rows are left out.
function ownTransferIds(rows) {
  const sides = new Map();
  for (const row of rows) {
    if (!row.transferId) continue;
    if (row.kind !== "transfer_out" && row.kind !== "transfer_in") continue;
    const seen = sides.get(row.transferId) || new Set();
    seen.add(row.kind);
    sides.set(row.transferId, seen);
  }
  const own = new Set();
  for (const [id, seen] of sides) {
    if (seen.has("transfer_out") && seen.has("transfer_in")) own.add(id);
  }
  return own;
}

// What leaves the account for a spending row, in cents: a payment is stored
// negative and counts up; a refund is stored positive and counts down.
function spentBy(row) {
  return -row.amountCents;
}

// The statistics for one month and the month before it.
//
//   types        each spending type: this month, last month, and the change
//   spentCents   this month's spending, all types together
//   moneyIn...   money in against money out, this month
//   topPayees    where this month's money went, most first
//
// A type never shows below zero: a refund this month for last month's order
// can lower Shop to nothing, not past it (the refund is still listed in
// refundsCents).
function insights(body) {
  const { month, rows, faults } = readInput(body);
  const bounds = monthBounds(month);
  // INTENTIONAL DEFECT (insightsOwnTransferCounted, REPORT): with the fault
  // armed the two sides of a move between the customer's own accounts are
  // never paired, so the move counts as Transfers spending and as money in.
  const own = faults.has("insightsOwnTransferCounted")
    ? new Set()
    : ownTransferIds(rows);
  // INTENTIONAL DEFECT (insightsOpeningCounted, REPORT): with the fault armed
  // the opening balance counts as money in, against the page's own note.
  const moneyInKinds = faults.has("insightsOpeningCounted")
    ? new Set([...MONEY_IN_KINDS, "opening"])
    : MONEY_IN_KINDS;
  // INTENTIONAL DEFECT (insightsRefundAsSpend, REPORT): with the fault armed a
  // shop refund adds its size to Shop instead of lowering it.
  const refundAsSpend = faults.has("insightsRefundAsSpend");
  const costOf = (row) =>
    refundAsSpend && row.kind === "shop_refund"
      ? row.amountCents
      : spentBy(row);

  // The running totals, per month.
  const spent = { this: new Map(), last: new Map() };
  for (const { type } of TYPES) {
    spent.this.set(type, 0);
    spent.last.set(type, 0);
  }
  const payees = new Map();
  let moneyInCents = 0;
  let refundsCents = 0;
  let ownTransfersLeftOut = 0;
  let skippedRows = 0;
  let countedRows = 0;

  for (const row of rows) {
    // Which month the row falls in, if either.
    const period =
      row.at >= bounds.thisStart && row.at < bounds.thisEnd
        ? "this"
        : row.at >= bounds.lastStart && row.at < bounds.thisStart
          ? "last"
          : null;
    if (!period) continue;
    if (!KINDS.has(row.kind)) {
      skippedRows += 1;
      continue;
    }
    // Both rows of a move between the customer's own accounts.
    if (own.has(row.transferId)) {
      if (period === "this" && row.kind === "transfer_out")
        ownTransfersLeftOut += 1;
      continue;
    }
    countedRows += period === "this" ? 1 : 0;

    const type = TYPE_OF_KIND.get(row.kind);
    if (type) {
      spent[period].set(type, spent[period].get(type) + costOf(row));
      if (period === "this") {
        if (row.kind === "shop_refund") refundsCents += row.amountCents;
        const name = payeeOf(row);
        const key = `${type}\u0000${name}`;
        const payee = payees.get(key) || {
          name,
          type,
          spentCents: 0,
          payments: 0,
        };
        payee.spentCents += costOf(row);
        if (row.kind !== "shop_refund") payee.payments += 1;
        payees.set(key, payee);
      }
    } else if (period === "this" && moneyInKinds.has(row.kind)) {
      moneyInCents += row.amountCents;
    }
  }

  // Each type, never below zero, with the change from last month.
  const types = TYPES.map(({ type, label }) => {
    const thisMonthCents = Math.max(0, spent.this.get(type));
    const lastMonthCents = Math.max(0, spent.last.get(type));
    return {
      type,
      label,
      thisMonthCents,
      lastMonthCents,
      changeCents: thisMonthCents - lastMonthCents,
    };
  });
  const spentCents = types.reduce((sum, t) => sum + t.thisMonthCents, 0);
  const lastMonthSpentCents = types.reduce(
    (sum, t) => sum + t.lastMonthCents,
    0,
  );

  // The payees money went to, most first; a name breaks a tie, so the order
  // never depends on the order the rows came in.
  const topPayees = [...payees.values()]
    .filter((payee) => payee.spentCents > 0)
    .sort((a, b) => b.spentCents - a.spentCents || a.name.localeCompare(b.name))
    .slice(0, TOP_PAYEES);

  return {
    month: bounds.month,
    lastMonth: bounds.lastMonth,
    types,
    spentCents,
    lastMonthSpentCents,
    moneyInCents,
    moneyOutCents: spentCents,
    refundsCents,
    topPayees,
    ownTransfersLeftOut,
    countedRows,
    skippedRows,
  };
}

module.exports = {
  FAULTS,
  InvalidInputError,
  MAX_ROWS,
  TOP_PAYEES,
  TYPES,
  insights,
  monthBounds,
};
