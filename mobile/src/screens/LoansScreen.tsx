// Loans: what a loan would cost (the bank's quote, with its monthly schedule
// on request), asking for one into an account, and the customer's loans with
// their decision. An Admin decides on the website. testIDs as on the
// website's loans page (web/src/pages/LoansPage.tsx).

// React's state, the phone's parts, navigation, and the icons.
import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { HandCoins } from "lucide-react-native";
// The bank's calls, the loader, money, the shared parts, the look.
import { BankError, listAccounts } from "../api";
import {
  LOAN_TERMS,
  MAX_LOAN_CENTS,
  MIN_LOAN_CENTS,
  listLoans,
  loanQuote,
  requestLoan,
  type LoanQuote,
} from "../moneyApi";
import { useLoad } from "../useLoad";
// Whether the keyboard is up: the button then sits right above it.
import { useKeyboardUp } from "../components/keyboard";
import { longDay, money, parseAmount, percent } from "../money";
import {
  Button,
  Choice,
  ErrorText,
  Field,
  Header,
  Line,
  Loading,
  Row,
  Screen,
  Section,
  Segments,
  text,
} from "../components/ui";
import { ACCOUNT_ICONS } from "./HomeScreen";
import { colors, fonts } from "../theme";

// A loan's status in words.
const STATUS: Record<string, string> = {
  pending: "Waiting for a decision",
  approved: "Approved",
  rejected: "Turned down",
};

export function LoansScreen() {
  const navigation = useNavigation();
  const { data, error, refreshing, pull, reload } = useLoad(async () => {
    const [accounts, loans] = await Promise.all([listAccounts(), listLoans()]);
    return { accounts: accounts.accounts, loans: loans.loans };
  });
  // The loan being shaped, its quote, and its problem.
  const [amount, setAmount] = useState("10000");
  const [term, setTerm] = useState<string>("24");
  const [accountId, setAccountId] = useState<string>();
  const [purpose, setPurpose] = useState("");
  const [quote, setQuote] = useState<LoanQuote | null>(null);
  const [showSchedule, setShowSchedule] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const cents = parseAmount(amount);
  const inRange =
    cents !== null && cents >= MIN_LOAN_CENTS && cents <= MAX_LOAN_CENTS;
  const into =
    data?.accounts.find((a) => a.id === accountId) ?? data?.accounts[0];

  // A fresh quote whenever the amount or the term changes (and fits).
  useEffect(() => {
    if (!inRange || cents === null) {
      setQuote(null);
      return;
    }
    let live = true;
    loanQuote(cents, Number(term))
      .then((q) => live && setQuote(q))
      .catch(() => live && setQuote(null));
    return () => {
      live = false;
    };
  }, [cents, term, inRange]);

  // Ask the bank for the loan.
  async function ask() {
    if (!into || cents === null) return;
    if (!inRange) {
      setProblem(
        `Ask for ${money(MIN_LOAN_CENTS)} to ${money(MAX_LOAN_CENTS)}.`,
      );
      return;
    }
    setBusy(true);
    setProblem(null);
    setSent(null);
    try {
      await requestLoan({
        accountId: into.id,
        amountCents: cents,
        termMonths: Number(term),
        purpose: purpose.trim(),
      });
      setSent(
        `Asked for ${money(cents)} over ${term} months. An Admin decides.`,
      );
      await reload();
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  // The form is taller than the room above the keyboard, so while the keyboard
  // is up, its message and button sit in the bar right above it.
  const typing = useKeyboardUp();
  const action = (
    <>
      <ErrorText testID="loan-error" message={problem} />
      {sent ? (
        <Text style={styles.sent} testID="loan-sent">
          {sent}
        </Text>
      ) : null}
      <Button
        testID="loan-submit"
        title="Ask for the loan"
        icon={HandCoins}
        busy={busy}
        onPress={ask}
      />
    </>
  );

  return (
    <Screen
      testID="loans-page"
      bar={typing && data ? action : undefined}
      header={<Header title="Loans" onBack={() => navigation.goBack()} />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="loans-error" message={error} />
      {!data ? (
        <Loading testID="loans-loading" />
      ) : (
        <>
          {/* The loan being shaped. */}
          <Section>Ask for a loan</Section>
          <Text style={text.small}>
            Ask for {money(MIN_LOAN_CENTS)} to {money(MAX_LOAN_CENTS)}. An Admin
            approves or turns it down.
          </Text>
          <Field
            testID="loan-amount"
            label="Amount"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="10000"
          />
          <Text style={styles.label}>Paid back over</Text>
          <Segments
            testID="loan-term"
            value={term}
            onChange={setTerm}
            options={LOAN_TERMS.map((t) => ({
              value: String(t),
              label: `${t} mo`,
            }))}
          />

          {/* What it would cost, from the bank. */}
          {quote ? (
            <>
              <Line
                label="Every month"
                value={money(quote.monthlyPaymentCents)}
                testID="quote-monthly"
              />
              <Line
                label="Yearly rate (APR)"
                value={percent(quote.aprBasisPoints, false)}
                testID="quote-apr"
              />
              <Line
                label="Interest in all"
                value={money(quote.totalInterestCents)}
                testID="quote-interest"
              />
              <Line
                label="Paid back in all"
                value={money(quote.totalRepaidCents)}
                testID="quote-total"
              />
              <Button
                testID="quote-toggle-schedule"
                title={
                  showSchedule
                    ? "Hide the monthly schedule"
                    : "Show the monthly schedule"
                }
                kind="ghost"
                onPress={() => setShowSchedule(!showSchedule)}
              />
              {showSchedule
                ? quote.schedule.map((m) => (
                    <Line
                      key={m.month}
                      label={`Month ${m.month}`}
                      value={`${money(m.paymentCents)} · ${money(m.balanceCents)} left`}
                    />
                  ))
                : null}
            </>
          ) : (
            <Text style={[text.small, styles.gap]}>
              {inRange
                ? "Working out the cost…"
                : "Enter an amount in range to see the cost."}
            </Text>
          )}

          {/* Into which account, and why. */}
          <Text style={styles.label}>Paid into</Text>
          {data.accounts.map((a) => (
            <Choice
              key={a.id}
              testID={`loan-account-${a.id}`}
              chosen={a.id === into?.id}
              icon={ACCOUNT_ICONS[a.kind]}
              title={a.name}
              subtitle={a.number}
              onPress={() => setAccountId(a.id)}
            />
          ))}
          <Field
            testID="loan-purpose"
            label="What it is for"
            value={purpose}
            onChangeText={setPurpose}
            placeholder="A car, a kitchen…"
            maxLength={80}
          />
          {typing ? null : action}

          {/* The customer's loans. */}
          <Section>Your loans</Section>
          {data.loans.length === 0 ? (
            <Text style={text.small} testID="loans-empty">
              No loans yet.
            </Text>
          ) : (
            data.loans.map((l) => (
              <Row
                key={l.id}
                testID={`loan-row-${l.id}`}
                icon={HandCoins}
                title={`${money(l.amountCents)} over ${l.termMonths} months`}
                subtitle={`${STATUS[l.status]} · ${money(l.monthlyPaymentCents)} a month · into ${l.accountNumber} · ${longDay(l.createdAt)}${l.decisionNote ? ` · ${l.decisionNote}` : ""}`}
                wrapSubtitle
              />
            ))
          )}
        </>
      )}
    </Screen>
  );
}

// The labels over the term and account choices, and the "sent" line.
const styles = StyleSheet.create({
  label: {
    color: colors.text2,
    fontFamily: fonts.medium,
    fontSize: 13,
    marginTop: 14,
  },
  sent: {
    color: colors.up,
    fontFamily: fonts.medium,
    fontSize: 14,
    marginTop: 12,
  },
  gap: { marginTop: 10 },
});
