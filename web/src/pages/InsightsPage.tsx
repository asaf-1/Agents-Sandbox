// Insights: where the customer's money went this month, next to last month
// (md/plans/insights-service-plan.md, Part 3). The bank reads their own
// history and the Insights service counts it; this page only shows the
// answer, or why there is none.

// React's state, the router's link, the change column's arrows, and the data
// cache.
import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
// The call, its types and the customer's money format.
import {
  formatMoney,
  getInsights,
  type BankSettings,
  type Insights,
  type InsightsPayee,
  type InsightsResponse,
  type InsightsTypeId,
} from "../bankApi";
// The sign-in card and the page heading.
import { SignInPrompt } from "../components/SignInPrompt";
import { PageHeader } from "../components/ui";
// The test's runKey and its flags, who is signed in, and links that keep the
// runKey.
import { useAppFlags, useRunKey } from "../useAppFlags";
import { useBankSession } from "../useBankSession";
import { bankPath, MONEY_KEY } from "../useMoney";

// A month ("2026-12") by name, in the customer's language: "December 2026".
function monthName(month: string, locale: string | undefined): string {
  return new Date(`${month}-01T00:00:00Z`).toLocaleDateString(
    locale ?? "en-US",
    { month: "long", year: "numeric", timeZone: "UTC" },
  );
}

// Where a link goes, and the page's name for screen readers.
type Target = { to: string; page: string };

// Where each type of spending is seen in the site. Transfers open the one
// account when one is picked, otherwise the accounts.
function typeTarget(
  type: InsightsTypeId,
  one: InsightsResponse["accounts"][number] | undefined,
): Target {
  switch (type) {
    case "bills":
      return { to: "/bank/bills", page: "Bill pay" };
    case "shop":
      return { to: "/shop/orders", page: "Your shop orders" };
    case "cards":
      return { to: "/bank/cards", page: "Cards" };
    case "coins":
      return { to: "/portfolio", page: "Portfolio" };
    case "transfers":
      return one
        ? { to: `/bank/accounts/${one.id}`, page: `${one.name}'s history` }
        : { to: "/bank", page: "Bank" };
  }
}

// A payee's own page: a coin opens its market page, the rest open where that
// kind of payment lives.
function payeeTarget(
  payee: InsightsPayee,
  one: InsightsResponse["accounts"][number] | undefined,
): Target {
  return payee.type === "coins"
    ? { to: `/markets/${encodeURIComponent(payee.name)}`, page: payee.name }
    : typeTarget(payee.type, one);
}

// A name that opens its page: plain text that lights up under the mouse.
function NameLink({
  target,
  runKey,
  children,
  testId,
}: {
  target: Target;
  runKey: string;
  children: string;
  testId?: string;
}) {
  return (
    <Link
      className="insights-link"
      to={bankPath(target.to, runKey)}
      title={`Open ${target.page}`}
      data-testid={testId}
    >
      {children}
    </Link>
  );
}

// The how-it-works note: what is counted, and what isn't.
function HowNote() {
  return (
    <div className="practice-save-note insights-how" data-testid="insights-how">
      <p>
        <strong>How Insights counts</strong>
      </p>
      <ul>
        <li>
          This month is the calendar month in UTC. Your date in the top bar
          doesn't move it.
        </li>
        <li>
          A move between two of your own accounts isn't spending. Pick one
          account to see it leave or arrive.
        </li>
        <li>A shop refund lowers Shop. It isn't money in.</li>
        <li>Your opening balance isn't money in.</li>
      </ul>
    </div>
  );
}

// Spending this month: the total, and a bar per type with its share.
function SpendingCard({
  data,
  money,
  runKey,
  one,
  shareOfIncome,
}: {
  data: Insights;
  money: (cents: number) => string;
  runKey: string;
  one: InsightsResponse["accounts"][number] | undefined;
  shareOfIncome: boolean;
}) {
  // Nothing spent: where to start.
  if (data.spentCents === 0) {
    return (
      <div className="card card-pad" data-testid="insights-spending">
        <h2>Spending this month</h2>
        <p className="insights-total" data-testid="insights-total">
          {money(0)}
        </p>
        <p className="insights-empty" data-testid="insights-empty">
          Nothing spent yet this month. Pay a bill, use a card, shop or buy a
          coin, and it shows here:{" "}
          <Link to={bankPath("/bank/bills", runKey)}>Bill pay</Link>,{" "}
          <Link to={bankPath("/bank/cards", runKey)}>Cards</Link>,{" "}
          <Link to={bankPath("/products", runKey)}>Shop</Link>,{" "}
          <Link to={bankPath("/markets", runKey)}>Markets</Link>.
        </p>
      </div>
    );
  }
  // The longest bar is the biggest type; each bar is its share of that.
  const most = Math.max(...data.types.map((t) => t.thisMonthCents));
  // Each type's share of what was spent, so the column adds up to 100%.
  // INTENTIONAL DEFECT (insightsShareOfIncome, REPORT): with the flag armed
  // the share is of money in instead, so the column no longer adds up to 100%.
  const whole =
    shareOfIncome && data.moneyInCents > 0
      ? data.moneyInCents
      : data.spentCents;
  return (
    <div className="card card-pad" data-testid="insights-spending">
      <h2>Spending this month</h2>
      <p className="muted">
        By type, across {one ? "this account" : "all your accounts"}.
      </p>
      <p className="insights-total" data-testid="insights-total">
        {money(data.spentCents)}
      </p>
      <ul className="insights-bars">
        {data.types.map((t) => (
          <li
            key={t.type}
            className="insights-bar"
            data-testid={`insights-type-${t.type}`}
          >
            <span className="insights-bar-name">
              <NameLink
                target={typeTarget(t.type, one)}
                runKey={runKey}
                testId={`insights-type-link-${t.type}`}
              >
                {t.label}
              </NameLink>
            </span>
            <span className="insights-bar-track" aria-hidden="true">
              <span
                className="insights-bar-fill"
                style={{
                  width: `${most ? Math.round((t.thisMonthCents / most) * 100) : 0}%`,
                }}
              />
            </span>
            <span
              className="insights-num"
              data-testid={`insights-type-amount-${t.type}`}
            >
              {money(t.thisMonthCents)}
            </span>
            <span
              className="insights-share"
              data-testid={`insights-type-share-${t.type}`}
            >
              {Math.round((t.thisMonthCents / whole) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// Money in and out: two figures, a split bar, and what was kept.
function FlowCard({
  data,
  money,
}: {
  data: Insights;
  money: (cents: number) => string;
}) {
  const total = data.moneyInCents + data.moneyOutCents;
  const inShare = total ? Math.round((data.moneyInCents / total) * 100) : 50;
  const net = data.moneyInCents - data.moneyOutCents;
  return (
    <div className="card card-pad" data-testid="insights-flow">
      <h2>Money in and out</h2>
      <p className="muted">
        This month. Money in is deposits, transfers from others, loans and coin
        sales.
      </p>
      <div className="insights-flow">
        <div>
          <p className="eyebrow">Money in</p>
          <p
            className="insights-flow-value insights-in"
            data-testid="insights-in"
          >
            {money(data.moneyInCents)}
          </p>
        </div>
        <div>
          <p className="eyebrow">Money out</p>
          <p
            className="insights-flow-value insights-out"
            data-testid="insights-out"
          >
            {money(data.moneyOutCents)}
          </p>
        </div>
      </div>
      <div className="insights-split" aria-hidden="true">
        <span className="insights-split-in" style={{ width: `${inShare}%` }} />
        <span
          className="insights-split-out"
          style={{ width: `${100 - inShare}%` }}
        />
      </div>
      <p className="insights-net" data-testid="insights-net">
        {total === 0 ? (
          "Nothing came in or went out yet this month."
        ) : net >= 0 ? (
          <>
            You kept <strong>{money(net)}</strong> of what came in.
          </>
        ) : (
          <>
            You spent <strong>{money(-net)}</strong> more than came in.
          </>
        )}
      </p>
    </div>
  );
}

// This month against last month: a thin row per type, the change in words.
function CompareCard({
  data,
  money,
  runKey,
  one,
  locale,
}: {
  data: Insights;
  money: (cents: number) => string;
  runKey: string;
  one: InsightsResponse["accounts"][number] | undefined;
  locale: string | undefined;
}) {
  return (
    <div className="card card-pad" data-testid="insights-compare">
      <h2>This month against last month</h2>
      <p className="muted">
        {monthName(data.month, locale)} against{" "}
        {monthName(data.lastMonth, locale)}. A green arrow up is more than last
        month, a red arrow down is less.
      </p>
      <ul className="insights-rows insights-compare">
        <li className="insights-head" aria-hidden="true">
          <span>Type</span>
          <span className="insights-num">This month</span>
          <span className="insights-num insights-last">Last month</span>
          <span className="insights-num">Change</span>
        </li>
        {data.types.map((t) => (
          <li key={t.type} data-testid={`insights-compare-${t.type}`}>
            <span>
              <NameLink target={typeTarget(t.type, one)} runKey={runKey}>
                {t.label}
              </NameLink>
            </span>
            <span className="insights-num">
              <span className="sr-only">This month </span>
              {money(t.thisMonthCents)}
            </span>
            <span className="insights-num insights-last">
              <span className="sr-only">Last month </span>
              {money(t.lastMonthCents)}
            </span>
            {/* An arrow for the change, not words, coloured by its sign: a
                green one up for more than last month, a red one down for less,
                a grey dash for the same. A screen reader still hears the
                words. */}
            <span
              className="insights-num"
              data-testid={`insights-change-${t.type}`}
            >
              {t.changeCents > 0 ? (
                <span className="insights-more" data-direction="more">
                  <ArrowUp className="insights-arrow" aria-hidden="true" />
                  {money(t.changeCents)}
                  <span className="sr-only"> more</span>
                </span>
              ) : t.changeCents < 0 ? (
                <span className="insights-less" data-direction="less">
                  <ArrowDown className="insights-arrow" aria-hidden="true" />
                  {money(-t.changeCents)}
                  <span className="sr-only"> less</span>
                </span>
              ) : (
                <span className="insights-same" data-direction="same">
                  <Minus className="insights-arrow" aria-hidden="true" />
                  <span className="sr-only">The same</span>
                </span>
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// The words for a type, in the payee list.
const TYPE_WORDS: Record<InsightsTypeId, string> = {
  bills: "Bills",
  shop: "Shop",
  cards: "Cards",
  coins: "Coins",
  transfers: "Transfers",
};

// Top payees: where most of this month's money went, most first.
function PayeesCard({
  data,
  money,
  runKey,
  one,
}: {
  data: Insights;
  money: (cents: number) => string;
  runKey: string;
  one: InsightsResponse["accounts"][number] | undefined;
}) {
  return (
    <div className="card card-pad" data-testid="insights-payees">
      <h2>Top payees</h2>
      <p className="muted">Where most of this month's money went.</p>
      {data.topPayees.length === 0 ? (
        <p className="insights-empty" data-testid="insights-payees-empty">
          Nobody paid yet this month.
        </p>
      ) : (
        <ol className="insights-rows insights-payees">
          {data.topPayees.map((p, i) => (
            <li
              key={`${p.type}-${p.name}`}
              data-testid={`insights-payee-${i + 1}`}
            >
              <span className="insights-rank" aria-hidden="true">
                {i + 1}
              </span>
              <span className="insights-payee-name">
                <NameLink
                  target={payeeTarget(p, one)}
                  runKey={runKey}
                  testId={`insights-payee-link-${i + 1}`}
                >
                  {p.name}
                </NameLink>
                <span className="insights-payee-sub">
                  {TYPE_WORDS[p.type]} · {p.payments}{" "}
                  {p.payments === 1 ? "payment" : "payments"}
                </span>
              </span>
              <span className="insights-num">{money(p.spentCents)}</span>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

// What was left out, in one line, when anything was.
function FootLine({
  data,
  money,
}: {
  data: Insights;
  money: (cents: number) => string;
}) {
  const parts: string[] = [];
  if (data.ownTransfersLeftOut > 0) {
    parts.push(
      `${data.ownTransfersLeftOut} ${data.ownTransfersLeftOut === 1 ? "move" : "moves"} between your own accounts left out`,
    );
  }
  if (data.refundsCents > 0) {
    parts.push(`refunds of ${money(data.refundsCents)} lowered Shop`);
  }
  if (parts.length === 0) return null;
  return (
    <p className="muted insights-foot" data-testid="insights-foot">
      This month: {parts.join("; ")}.
    </p>
  );
}

// The page.
export function InsightsPage() {
  // The runKey and its planted-bug flags, who is signed in, and their money
  // format.
  const runKey = useRunKey();
  const flags = useAppFlags(runKey);
  const { account: me, user, isLoading } = useBankSession();
  const settings: BankSettings | undefined = me?.settings;
  const money = (cents: number) => formatMoney(cents, settings);

  // All accounts, or the one picked in the dropdown.
  const [account, setAccount] = useState("all");
  const answer = useQuery({
    queryKey: [...MONEY_KEY, "insights", runKey, account],
    queryFn: () => getInsights(account, runKey),
    enabled: Boolean(user),
    staleTime: 0,
    // The last numbers stay while another account's arrive, so the dropdown
    // never disappears under the mouse.
    placeholderData: keepPreviousData,
  });
  const body = answer.data;
  const one = body?.accounts.find((a) => a.id === account);

  return (
    <section data-testid="insights-page" className="page">
      <PageHeader
        eyebrow="Money"
        title="Insights"
        description={
          <p className="page-sub">
            Where your money went this month, next to last month, worked out
            from your own history. Pick an account to count it on its own.
          </p>
        }
      />

      {/* Signed out: the sign-in card, which comes back here. */}
      {!isLoading && !user && (
        <SignInPrompt next="/insights" title="Log in to see your Insights" />
      )}

      {/* The bank didn't answer. */}
      {answer.isError && (
        <p role="alert" className="callout" data-testid="insights-error">
          {(answer.error as Error).message}
        </p>
      )}

      {user && !body && !answer.isError && (
        <p className="state" data-testid="insights-loading">
          Loading…
        </p>
      )}

      {body && (
        <>
          {/* The account dropdown, and the month counted. */}
          <div className="insights-toolbar">
            <div className="field">
              <label htmlFor="insights-account">Account</label>
              <select
                id="insights-account"
                data-testid="insights-account"
                value={account}
                onChange={(event) => setAccount(event.target.value)}
              >
                <option value="all">
                  All accounts ({body.accounts.length})
                </option>
                {body.accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} · {a.number}
                  </option>
                ))}
              </select>
            </div>
            <p className="insights-month" data-testid="insights-month">
              Month <strong>{monthName(body.month, settings?.locale)}</strong>,
              in UTC
            </p>
          </div>

          <HowNote />

          {/* The service can't answer: why, and Try again. */}
          {!body.available && (
            <div
              className="callout"
              role="status"
              data-testid="insights-unavailable"
            >
              <p>
                <strong>Insights isn't available right now.</strong>{" "}
                <span data-testid="insights-reason">{body.message}</span> The
                rest of the bank works as usual.
              </p>
              <div className="btn-row">
                <button
                  type="button"
                  className="btn btn-sm"
                  data-testid="insights-retry"
                  disabled={answer.isFetching}
                  onClick={() => void answer.refetch()}
                >
                  {answer.isFetching ? "Trying…" : "Try again"}
                </button>
              </div>
            </div>
          )}

          {/* The four cards, and what was left out. */}
          {body.available && body.insights && (
            <>
              {/* Which account the cards show, and busy while the next
                  account's numbers are on their way. */}
              <div
                className="insights-grid"
                data-testid="insights-cards"
                data-account={body.account}
                aria-busy={answer.isPlaceholderData}
              >
                <SpendingCard
                  data={body.insights}
                  money={money}
                  runKey={runKey}
                  one={one}
                  shareOfIncome={flags?.insightsShareOfIncome ?? false}
                />
                <FlowCard data={body.insights} money={money} />
                <CompareCard
                  data={body.insights}
                  money={money}
                  runKey={runKey}
                  one={one}
                  locale={settings?.locale}
                />
                <PayeesCard
                  data={body.insights}
                  money={money}
                  runKey={runKey}
                  one={one}
                />
              </div>
              <FootLine data={body.insights} money={money} />
            </>
          )}
        </>
      )}
    </section>
  );
}
