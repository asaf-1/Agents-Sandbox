// The Pay tab: its menu (send money, pay a bill, money requests), Bill pay
// (pay now with a check and a receipt, payees, scheduled payments, recent
// payments), scheduling a payment, money requests (ask, pay, decline,
// cancel) and paying one. Every payment carries a payment key, so pressing
// again is a replay at the bank, never a second payment. testIDs as on the
// website's pages (web/src/pages/BillPayPage.tsx, RequestsPage.tsx).

// React's state, the phone's parts, navigation, and the icons.
import { useMemo, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  BadgeDollarSign,
  CalendarClock,
  CircleCheck,
  Receipt,
  Send,
  Trash2,
  UserRound,
} from "lucide-react-native";
// The bank's calls, the loader, money, the shared parts, the look.
import { BankError, listAccounts, type MoneyAccount } from "../api";
import {
  addPayee,
  answerRequest,
  askForMoney,
  cancelScheduled,
  deletePayee,
  listBillPayments,
  listPayees,
  listRequests,
  listScheduled,
  payBill,
  payRequest,
  schedulePayment,
  type RepeatKind,
} from "../moneyApi";
import { useLoad } from "../useLoad";
import { longDay, money, newPaymentKey, parseAmount, shortDay } from "../money";
import {
  Button,
  Choice,
  Empty,
  ErrorText,
  Field,
  Header,
  Line,
  Loading,
  Row,
  Screen,
  Section,
  Segments,
  SmallButton,
  text,
} from "../components/ui";
import { ACCOUNT_ICONS } from "./HomeScreen";
import { colors, fonts } from "../theme";
import type { PayStack } from "../navigation";

// The navigation every Pay screen uses.
type PayNav = NativeStackNavigationProp<PayStack>;

// An account as "Checking · PB-1000-0001".
const accountLabel = (a: MoneyAccount) => `${a.name} · ${a.number}`;

// The account choices, with what is in each.
function AccountChoices({
  prefix,
  accounts,
  chosenId,
  onChoose,
}: {
  prefix: string;
  accounts: MoneyAccount[];
  chosenId: string | undefined;
  onChoose: (id: string) => void;
}) {
  return (
    <>
      {accounts.map((a) => (
        <Choice
          key={a.id}
          testID={`${prefix}-${a.id}`}
          chosen={a.id === chosenId}
          icon={ACCOUNT_ICONS[a.kind]}
          title={a.name}
          subtitle={`${money(a.balanceCents)} available`}
          onPress={() => onChoose(a.id)}
        />
      ))}
    </>
  );
}

// --- The Pay menu ---------------------------------------------------------------------

export function PayHomeScreen() {
  const navigation = useNavigation<PayNav>();
  // How many requests wait for the customer's answer.
  const { data } = useLoad(listRequests);
  const waiting = data?.incoming.filter((r) => r.status === "pending").length;

  return (
    <Screen testID="pay-page" header={<Header title="Pay" />}>
      <Row
        testID="pay-transfer"
        icon={Send}
        title="Send money"
        subtitle="To any account number"
        chevron
        onPress={() => navigation.navigate("Transfer")}
      />
      <Row
        testID="pay-bills"
        icon={Receipt}
        title="Pay a bill"
        subtitle="Payees, scheduled and recent"
        chevron
        onPress={() => navigation.navigate("BillPay")}
      />
      <Row
        testID="pay-requests"
        icon={BadgeDollarSign}
        title="Money requests"
        subtitle={
          waiting
            ? `${waiting} waiting for your answer`
            : "Ask for money, and answer what others asked"
        }
        chevron
        onPress={() => navigation.navigate("Requests")}
      />
    </Screen>
  );
}

// --- Bill pay ------------------------------------------------------------------------------

export function BillPayScreen() {
  const navigation = useNavigation<PayNav>();
  // The accounts, payees, scheduled and recent payments, all at once.
  const { data, error, refreshing, pull, reload } = useLoad(async () => {
    const [accounts, payees, scheduled, payments] = await Promise.all([
      listAccounts(),
      listPayees(),
      listScheduled(),
      listBillPayments(),
    ]);
    return {
      accounts: accounts.accounts,
      payees: payees.payees,
      scheduled: scheduled.payments,
      payments: payments.payments,
    };
  });
  // The payment being filled in, and its problem.
  const [fromId, setFromId] = useState<string>();
  const [payeeId, setPayeeId] = useState<string>();
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  // A new payee being typed, and its problem.
  const [name, setName] = useState("");
  const [reference, setReference] = useState("");
  const [payeeProblem, setPayeeProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const from = data?.accounts.find((a) => a.id === fromId) ?? data?.accounts[0];
  const payee = data?.payees.find((p) => p.id === payeeId) ?? data?.payees[0];

  // Check what the app can, then go to the check screen.
  function review() {
    const cents = parseAmount(amount);
    if (!from || !payee) return;
    if (cents === null || cents <= 0) {
      setProblem("Enter an amount above $0.00, like 25 or 25.50.");
    } else if (cents > from.balanceCents) {
      setProblem(
        `That is more than ${money(from.balanceCents)}, the money in ${from.name}.`,
      );
    } else {
      setProblem(null);
      navigation.navigate("BillReview", {
        fromAccountId: from.id,
        fromLabel: accountLabel(from),
        payeeId: payee.id,
        payeeLabel: `${payee.name} · ${payee.reference}`,
        amountCents: cents,
        memo: memo.trim(),
      });
    }
  }

  // Save a payee, then show the lists again.
  async function savePayee() {
    setBusy("payee");
    setPayeeProblem(null);
    try {
      await addPayee({ name: name.trim(), reference: reference.trim() });
      setName("");
      setReference("");
      await reload();
    } catch (caught) {
      setPayeeProblem(
        caught instanceof BankError ? caught.message : String(caught),
      );
    } finally {
      setBusy(null);
    }
  }

  // Ask first, then delete a payee.
  function removePayee(id: string, payeeName: string) {
    Alert.alert(
      "Delete payee?",
      `${payeeName} will be removed. Payments already made stay.`,
      [
        { text: "Keep", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deletePayee(id);
            } finally {
              void reload();
            }
          },
        },
      ],
    );
  }

  return (
    <Screen
      testID="bills-page"
      header={<Header title="Pay a bill" onBack={() => navigation.goBack()} />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="bills-error" message={error} />
      {!data ? (
        <Loading testID="bills-loading" />
      ) : (
        <>
          {/* Pay now: needs a payee first. */}
          <Section>Pay now</Section>
          {data.payees.length === 0 ? (
            <Text style={text.lead} testID="pay-needs-payee">
              Add a payee below first, then pay them here.
            </Text>
          ) : (
            <>
              <Text style={styles.label}>From</Text>
              <AccountChoices
                prefix="pay-from"
                accounts={data.accounts}
                chosenId={from?.id}
                onChoose={setFromId}
              />
              <Text style={styles.label}>To</Text>
              {data.payees.map((p) => (
                <Choice
                  key={p.id}
                  testID={`pay-payee-${p.id}`}
                  chosen={p.id === payee?.id}
                  icon={UserRound}
                  title={p.name}
                  subtitle={p.reference}
                  onPress={() => setPayeeId(p.id)}
                />
              ))}
              <Field
                testID="pay-amount"
                label="Amount"
                value={amount}
                onChangeText={setAmount}
                keyboardType="decimal-pad"
                placeholder="0.00"
              />
              <Field
                testID="pay-memo"
                label="Memo (optional)"
                value={memo}
                onChangeText={setMemo}
                placeholder="What it is for"
                maxLength={140}
              />
              <ErrorText testID="pay-error" message={problem} />
              <Button testID="pay-review" title="Review" onPress={review} />
            </>
          )}

          {/* Payees: who can be paid, and adding one. */}
          <Section>Payees</Section>
          {data.payees.map((p) => (
            <Row
              key={p.id}
              testID={`payee-row-${p.id}`}
              icon={UserRound}
              title={p.name}
              subtitle={p.reference}
              right={
                <SmallButton
                  testID={`payee-delete-${p.id}`}
                  title="Delete"
                  danger
                  icon={Trash2}
                  onPress={() => removePayee(p.id, p.name)}
                />
              }
            />
          ))}
          <Field
            testID="payee-name"
            label="Payee name"
            value={name}
            onChangeText={setName}
            placeholder="City Power"
          />
          <Field
            testID="payee-reference"
            label="Their reference for you"
            value={reference}
            onChangeText={setReference}
            autoCapitalize="characters"
            placeholder="ACC-100234"
          />
          <ErrorText testID="payee-error" message={payeeProblem} />
          <Button
            testID="payee-add"
            title="Add payee"
            kind="ghost"
            busy={busy === "payee"}
            onPress={savePayee}
          />

          {/* Scheduled payments: the bank pays them on their dates. */}
          <Section>Scheduled payments</Section>
          {data.scheduled.length === 0 ? (
            <Text style={text.small} testID="sched-empty">
              Nothing scheduled.
            </Text>
          ) : (
            data.scheduled.map((s) => (
              <Row
                key={s.id}
                testID={`sched-row-${s.id}`}
                icon={CalendarClock}
                title={`${s.payeeName} · ${money(s.amountCents)}`}
                subtitle={`${s.repeat === "once" ? "Once" : s.repeat === "weekly" ? "Every week" : "Every month"} · ${
                  s.status === "active"
                    ? `next ${longDay(s.nextDue)}`
                    : s.status
                } · from ${s.accountName}`}
                wrapSubtitle
                right={
                  s.status === "active" ? (
                    <SmallButton
                      testID={`sched-cancel-${s.id}`}
                      title="Cancel"
                      onPress={async () => {
                        await cancelScheduled(s.id);
                        void reload();
                      }}
                    />
                  ) : null
                }
              />
            ))
          )}
          <Button
            testID="sched-new"
            title="Schedule a payment"
            kind="ghost"
            icon={CalendarClock}
            disabled={data.payees.length === 0}
            onPress={() => navigation.navigate("Schedule")}
          />

          {/* Bills paid so far. */}
          <Section>Recent payments</Section>
          {data.payments.length === 0 ? (
            <Text style={text.small} testID="payments-empty">
              No bills paid yet.
            </Text>
          ) : (
            data.payments.map((p) => (
              <Row
                key={p.id}
                testID={`payment-row-${p.id}`}
                icon={Receipt}
                title={p.payeeName}
                subtitle={`${p.memo ? `${p.memo} · ` : ""}${shortDay(p.createdAt)}`}
                right={
                  <Text style={styles.amount}>−{money(p.amountCents)}</Text>
                }
              />
            ))
          )}
        </>
      )}
    </Screen>
  );
}

// The check before paying a bill.
export function BillReviewScreen() {
  const navigation = useNavigation<PayNav>();
  const pay = useRoute<RouteProp<PayStack, "BillReview">>().params;
  // One payment key for this check: every press of Pay uses the same one.
  const paymentKey = useMemo(() => newPaymentKey(), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Pay; the receipt replaces this screen, so Back can't pay again.
  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const result = await payBill(
        {
          fromAccountId: pay.fromAccountId,
          payeeId: pay.payeeId,
          amountCents: pay.amountCents,
          memo: pay.memo,
        },
        paymentKey,
      );
      navigation.replace("BillReceipt", {
        amountCents: pay.amountCents,
        payeeLabel: pay.payeeLabel,
        fromLabel: pay.fromLabel,
        balanceAfterCents: result.fromAccount.balanceCents,
        replayed: result.replayed,
      });
    } catch (caught) {
      setError(
        caught instanceof BankError ? caught.message : "The payment failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      testID="pay-summary"
      header={
        <Header
          title="Check before paying"
          onBack={() => navigation.goBack()}
        />
      }
    >
      <Line label="From" value={pay.fromLabel} testID="pay-summary-from" />
      <Line label="To" value={pay.payeeLabel} testID="pay-summary-payee" />
      <Line
        label="Amount"
        value={money(pay.amountCents)}
        testID="pay-summary-amount"
      />
      <Line label="Memo" value={pay.memo || "-"} testID="pay-summary-memo" />
      <Button
        testID="pay-confirm"
        title="Pay"
        icon={Send}
        busy={busy}
        onPress={confirm}
      />
      <ErrorText testID="pay-send-error" message={error} />
      <Button
        testID="pay-back"
        title="Back"
        kind="ghost"
        onPress={() => navigation.goBack()}
      />
    </Screen>
  );
}

// The receipt of a bill paid.
export function BillReceiptScreen() {
  const navigation = useNavigation<PayNav>();
  const receipt = useRoute<RouteProp<PayStack, "BillReceipt">>().params;
  return (
    <Screen testID="pay-receipt">
      <Done
        amount={money(receipt.amountCents)}
        line={`paid to ${receipt.payeeLabel}`}
        amountTestID="pay-receipt-amount"
        replayed={receipt.replayed}
      />
      <Line label="From" value={receipt.fromLabel} />
      <Line
        label="New balance"
        value={money(receipt.balanceAfterCents)}
        testID="pay-receipt-balance"
      />
      <Button
        testID="pay-again"
        title="Done"
        onPress={() => navigation.popTo("BillPay")}
      />
    </Screen>
  );
}

// A green tick, the amount, and what happened.
function Done({
  amount,
  line,
  amountTestID,
  replayed,
}: {
  amount: string;
  line: string;
  amountTestID: string;
  replayed?: boolean;
}) {
  return (
    <View style={styles.okWrap}>
      <View style={styles.ok}>
        <CircleCheck color={colors.up} size={36} />
      </View>
      <Text style={text.big} testID={amountTestID}>
        {amount}
      </Text>
      <Text style={[text.lead, styles.centre]}>{line}</Text>
      {replayed ? (
        <Text style={text.small}>
          The bank had this payment already: nothing was paid twice.
        </Text>
      ) : null}
    </View>
  );
}

// --- Schedule a payment ------------------------------------------------------------------

export function ScheduleScreen() {
  const navigation = useNavigation<PayNav>();
  const { data, error } = useLoad(async () => {
    const [accounts, payees, scheduled] = await Promise.all([
      listAccounts(),
      listPayees(),
      listScheduled(),
    ]);
    return {
      accounts: accounts.accounts,
      payees: payees.payees,
      today: scheduled.today,
    };
  });
  // What is being scheduled, and its problem.
  const [fromId, setFromId] = useState<string>();
  const [payeeId, setPayeeId] = useState<string>();
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState("");
  const [repeat, setRepeat] = useState<RepeatKind>("once");
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const from = data?.accounts.find((a) => a.id === fromId) ?? data?.accounts[0];
  const payee = data?.payees.find((p) => p.id === payeeId) ?? data?.payees[0];
  const firstDue = date || data?.today || "";

  // Schedule it at the bank; back to Bill pay when it is saved.
  async function save() {
    const cents = parseAmount(amount);
    if (!from || !payee) return;
    if (cents === null || cents <= 0) {
      setProblem("Enter an amount above $0.00, like 25 or 25.50.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(firstDue)) {
      setProblem("Enter the first date as YYYY-MM-DD, like 2026-12-31.");
      return;
    }
    setBusy(true);
    setProblem(null);
    try {
      await schedulePayment({
        fromAccountId: from.id,
        payeeId: payee.id,
        amountCents: cents,
        memo: memo.trim(),
        repeat,
        firstDue,
      });
      navigation.goBack();
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      testID="sched-form"
      header={
        <Header title="Schedule a payment" onBack={() => navigation.goBack()} />
      }
    >
      <ErrorText testID="sched-load-error" message={error} />
      {!data ? (
        <Loading testID="sched-loading" />
      ) : (
        <>
          <Text style={styles.label}>From</Text>
          <AccountChoices
            prefix="sched-from"
            accounts={data.accounts}
            chosenId={from?.id}
            onChoose={setFromId}
          />
          <Text style={styles.label}>To</Text>
          {data.payees.map((p) => (
            <Choice
              key={p.id}
              testID={`sched-payee-${p.id}`}
              chosen={p.id === payee?.id}
              icon={UserRound}
              title={p.name}
              subtitle={p.reference}
              onPress={() => setPayeeId(p.id)}
            />
          ))}
          <Field
            testID="sched-amount"
            label="Amount"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
          />
          <Field
            testID="sched-date"
            label={`First date (the bank's today is ${data.today})`}
            value={date}
            onChangeText={setDate}
            placeholder={data.today}
            autoCorrect={false}
          />
          <Text style={styles.label}>Repeat</Text>
          <Segments
            testID="sched-repeat"
            value={repeat}
            onChange={setRepeat}
            options={[
              { value: "once", label: "Once" },
              { value: "weekly", label: "Weekly" },
              { value: "monthly", label: "Monthly" },
            ]}
          />
          <Field
            testID="sched-memo"
            label="Memo (optional)"
            value={memo}
            onChangeText={setMemo}
            placeholder="What it is for"
            maxLength={140}
          />
          <ErrorText testID="sched-error" message={problem} />
          <Button
            testID="sched-add"
            title="Schedule it"
            icon={CalendarClock}
            busy={busy}
            onPress={save}
          />
        </>
      )}
    </Screen>
  );
}

// --- Money requests ------------------------------------------------------------------------

// A request's status in words.
const REQUEST_STATUS: Record<string, string> = {
  pending: "Waiting",
  paid: "Paid",
  declined: "Declined",
  cancelled: "Cancelled",
};

export function RequestsScreen() {
  const navigation = useNavigation<PayNav>();
  const { data, error, refreshing, pull, reload } = useLoad(async () => {
    const [accounts, requests] = await Promise.all([
      listAccounts(),
      listRequests(),
    ]);
    return { accounts: accounts.accounts, ...requests };
  });
  // The request being typed, its answer, and its problem.
  const [intoId, setIntoId] = useState<string>();
  const [fromNumber, setFromNumber] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  const into = data?.accounts.find((a) => a.id === intoId) ?? data?.accounts[0];

  // Ask the bank to send the request.
  async function ask() {
    const cents = parseAmount(amount);
    if (!into) return;
    if (!/^PB-\d{4}-\d{4}$/.test(fromNumber.trim().toUpperCase())) {
      setProblem("Enter the account number to ask, like PB-1000-0002.");
      return;
    }
    if (cents === null || cents <= 0) {
      setProblem("Enter an amount above $0.00, like 25 or 25.50.");
      return;
    }
    setBusy(true);
    setProblem(null);
    setSent(null);
    try {
      await askForMoney({
        toAccountId: into.id,
        fromAccountNumber: fromNumber.trim().toUpperCase(),
        amountCents: cents,
        memo: memo.trim(),
      });
      setSent(`Asked ${fromNumber.trim().toUpperCase()} for ${money(cents)}.`);
      setFromNumber("");
      setAmount("");
      setMemo("");
      await reload();
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  // Decline one asked of the customer, or cancel one they sent.
  async function answer(id: string, action: "decline" | "cancel") {
    try {
      await answerRequest(id, action);
    } finally {
      void reload();
    }
  }

  return (
    <Screen
      testID="requests-page"
      header={
        <Header title="Money requests" onBack={() => navigation.goBack()} />
      }
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="requests-error" message={error} />
      {!data ? (
        <Loading testID="requests-loading" />
      ) : (
        <>
          {/* Asked of the customer: pay or decline. */}
          <Section>Asked of you</Section>
          {data.incoming.length === 0 ? (
            <Text style={text.small} testID="incoming-empty">
              Nobody has asked you for money.
            </Text>
          ) : (
            data.incoming.map((r) => (
              <View
                key={r.id}
                testID={`incoming-row-${r.id}`}
                style={styles.request}
              >
                <Row
                  icon={BadgeDollarSign}
                  title={`${r.requesterName} · ${money(r.amountCents)}`}
                  subtitle={`${r.memo ? `${r.memo} · ` : ""}${REQUEST_STATUS[r.status]} · ${shortDay(r.createdAt)}`}
                  wrapSubtitle
                />
                {r.status === "pending" ? (
                  <View style={styles.twoButtons}>
                    <View style={styles.grow}>
                      <Button
                        testID={`request-pay-${r.id}`}
                        title="Pay"
                        onPress={() =>
                          navigation.navigate("PayRequest", {
                            requestId: r.id,
                            amountCents: r.amountCents,
                            requesterName: r.requesterName,
                            memo: r.memo,
                          })
                        }
                      />
                    </View>
                    <View style={styles.grow}>
                      <Button
                        testID={`request-decline-${r.id}`}
                        title="Decline"
                        kind="ghost"
                        onPress={() => void answer(r.id, "decline")}
                      />
                    </View>
                  </View>
                ) : null}
              </View>
            ))
          )}

          {/* Asked by the customer: cancel one still waiting. */}
          <Section>You asked</Section>
          {data.outgoing.length === 0 ? (
            <Text style={text.small} testID="outgoing-empty">
              You haven't asked anyone yet.
            </Text>
          ) : (
            data.outgoing.map((r) => (
              <Row
                key={r.id}
                testID={`outgoing-row-${r.id}`}
                icon={BadgeDollarSign}
                title={`${r.payerAccountNumber} · ${money(r.amountCents)}`}
                subtitle={`${r.memo ? `${r.memo} · ` : ""}${REQUEST_STATUS[r.status]} · into ${r.toAccountNumber}`}
                wrapSubtitle
                right={
                  r.status === "pending" ? (
                    <SmallButton
                      testID={`request-cancel-${r.id}`}
                      title="Cancel"
                      onPress={() => void answer(r.id, "cancel")}
                    />
                  ) : null
                }
              />
            ))
          )}

          {/* Ask someone for money. */}
          <Section>Ask for money</Section>
          <Text style={styles.label}>Paid into</Text>
          <AccountChoices
            prefix="request-into"
            accounts={data.accounts}
            chosenId={into?.id}
            onChoose={setIntoId}
          />
          <Field
            testID="request-from"
            label="Ask this account number"
            value={fromNumber}
            onChangeText={setFromNumber}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="PB-1000-0002"
          />
          <Field
            testID="request-amount"
            label="Amount"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
          />
          <Field
            testID="request-memo"
            label="What it is for (optional)"
            value={memo}
            onChangeText={setMemo}
            maxLength={140}
          />
          <ErrorText testID="request-error" message={problem} />
          {sent ? (
            <Text style={styles.sent} testID="request-sent">
              {sent}
            </Text>
          ) : null}
          <Button
            testID="request-submit"
            title="Ask"
            icon={BadgeDollarSign}
            busy={busy}
            onPress={ask}
          />
        </>
      )}
    </Screen>
  );
}

// Paying a request: from which account, then Pay.
export function PayRequestScreen() {
  const navigation = useNavigation<PayNav>();
  const asked = useRoute<RouteProp<PayStack, "PayRequest">>().params;
  const { data, error } = useLoad(listAccounts);
  const paymentKey = useMemo(() => newPaymentKey(), []);
  const [fromId, setFromId] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [paid, setPaid] = useState<number | null>(null);

  const from = data?.accounts.find((a) => a.id === fromId) ?? data?.accounts[0];

  // Pay it, once per payment key.
  async function confirm() {
    if (!from) return;
    setBusy(true);
    setProblem(null);
    try {
      const result = await payRequest(asked.requestId, from.id, paymentKey);
      setPaid(result.fromAccount.balanceCents);
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      testID="request-pay-dialog"
      header={
        <Header title="Pay a request" onBack={() => navigation.goBack()} />
      }
    >
      {paid !== null ? (
        <>
          <Done
            amount={money(asked.amountCents)}
            line={`paid to ${asked.requesterName}`}
            amountTestID="request-paid-amount"
          />
          <Line
            label="New balance"
            value={money(paid)}
            testID="request-paid-balance"
          />
          <Button
            testID="request-paid-done"
            title="Done"
            onPress={() => navigation.goBack()}
          />
        </>
      ) : (
        <>
          <Line label="To" value={asked.requesterName} />
          <Line label="Amount" value={money(asked.amountCents)} />
          <Line label="For" value={asked.memo || "-"} />
          <ErrorText testID="request-pay-load-error" message={error} />
          <Text style={styles.label}>From</Text>
          {data ? (
            <AccountChoices
              prefix="request-pay-from"
              accounts={data.accounts}
              chosenId={from?.id}
              onChoose={setFromId}
            />
          ) : (
            <Loading testID="request-pay-loading" />
          )}
          <ErrorText testID="request-pay-error" message={problem} />
          <Button
            testID="request-pay-confirm"
            title="Pay"
            icon={Send}
            busy={busy}
            onPress={confirm}
          />
          <Button
            testID="request-pay-cancel"
            title="Cancel"
            kind="ghost"
            onPress={() => navigation.goBack()}
          />
        </>
      )}
    </Screen>
  );
}

// Labels over choices, amounts, the two buttons of a request, the receipt.
const styles = StyleSheet.create({
  label: {
    color: colors.text2,
    fontFamily: fonts.medium,
    fontSize: 13,
    marginTop: 14,
  },
  amount: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  request: {
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    paddingBottom: 10,
  },
  twoButtons: { flexDirection: "row", gap: 10 },
  grow: { flex: 1 },
  sent: {
    color: colors.up,
    fontFamily: fonts.medium,
    fontSize: 14,
    marginTop: 12,
  },
  okWrap: { alignItems: "center", gap: 6, marginTop: 40, marginBottom: 18 },
  ok: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "rgba(52,211,153,0.15)",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 6,
  },
  centre: { textAlign: "center" },
});
