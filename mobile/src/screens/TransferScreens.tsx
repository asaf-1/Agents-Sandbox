// Send money, in three screens: the form (from, to, amount, memo), the check
// before sending, and the receipt. The app checks what it can before asking
// the bank, and the bank checks everything again. One payment key per check
// screen: pressing Send twice is a replay at the bank, never a second payment.
// testIDs as on the website's transfer page (web/src/pages/TransferPage.tsx).

// React's state, the phone's parts, navigation, and the icons.
import { useMemo, useRef, useState } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type TextInputInstance,
} from "react-native";
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { CircleCheck, Send } from "lucide-react-native";
// The bank's calls, the loader, money, the shared parts, the look.
import { BankError, listAccounts, makeTransfer } from "../api";
import { useLoad } from "../useLoad";
import { newPaymentKey, parseAmount, money } from "../money";
import {
  Badge,
  Button,
  ErrorText,
  Field,
  Header,
  Loading,
  Screen,
  Section,
  text,
} from "../components/ui";
import { ACCOUNT_ICONS } from "./HomeScreen";
import { colors, fonts } from "../theme";
import type { TransferStack } from "../navigation";

// The account number's shape: PB-1000-0001.
const ACCOUNT_NUMBER = /^PB-\d{4}-\d{4}$/;

// --- 1. The form ------------------------------------------------------------------

export function TransferScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TransferStack>>();
  const { data, error } = useLoad(listAccounts);
  // What the person chose and typed, and what is wrong with it.
  const [fromId, setFromId] = useState<string | null>(null);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [memo, setMemo] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  // The amount and memo boxes, for the keyboard's Next key.
  const amountBox = useRef<TextInputInstance>(null);
  const memoBox = useRef<TextInputInstance>(null);

  // The chosen account: the first one until the person picks another.
  const from = data?.accounts.find((a) => a.id === fromId) ?? data?.accounts[0];

  // Check what the app can, then go to the check screen.
  function review() {
    const cents = parseAmount(amount);
    const number = to.trim().toUpperCase();
    if (!from) return;
    if (!ACCOUNT_NUMBER.test(number)) {
      setProblem("Enter an account number like PB-1000-0002.");
    } else if (number === from.number) {
      setProblem(
        "Pick another account to send to: this is the one it comes from.",
      );
    } else if (cents === null || cents <= 0) {
      setProblem("Enter an amount above $0.00, like 25 or 25.50.");
    } else if (cents > from.balanceCents) {
      setProblem(
        `That is more than ${money(from.balanceCents)}, the money in ${from.name}.`,
      );
    } else {
      setProblem(null);
      navigation.navigate("Review", {
        fromAccountId: from.id,
        fromLabel: `${from.name} · ${from.number}`,
        toAccountNumber: number,
        amountCents: cents,
        memo: memo.trim(),
      });
    }
  }

  return (
    <Screen
      testID="transfer-page"
      header={<Header title="Send money" onBack={() => navigation.goBack()} />}
    >
      <ErrorText testID="transfer-load-error" message={error} />
      {!data ? (
        <Loading testID="transfer-loading" />
      ) : (
        <>
          {/* From: one choice per account, with what is in it. */}
          <Section>From</Section>
          {data.accounts.map((a) => {
            const chosen = a.id === from?.id;
            const Icon = ACCOUNT_ICONS[a.kind];
            return (
              <Pressable
                key={a.id}
                testID={`transfer-from-${a.id}`}
                accessibilityRole="radio"
                accessibilityState={{ selected: chosen }}
                accessibilityLabel={`From ${a.name}, ${money(a.balanceCents)} available`}
                onPress={() => setFromId(a.id)}
                style={[styles.choice, chosen && styles.choiceOn]}
              >
                <View style={[styles.radio, chosen && styles.radioOn]} />
                {Icon ? <Badge icon={Icon} /> : null}
                <View style={styles.grow}>
                  <Text style={styles.choiceTitle}>{a.name}</Text>
                  <Text style={text.small}>
                    {money(a.balanceCents)} available
                  </Text>
                </View>
              </Pressable>
            );
          })}

          {/* To, how much, and what for. The keyboard's Next key moves on to
              the next box with the keyboard still open; Done on the last one
              closes it. */}
          <Field
            testID="transfer-to-number"
            label="To account number"
            value={to}
            onChangeText={setTo}
            autoCapitalize="characters"
            autoCorrect={false}
            placeholder="PB-1000-0002"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => amountBox.current?.focus()}
          />
          <Field
            ref={amountBox}
            testID="transfer-amount"
            label="Amount"
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
            placeholder="0.00"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => memoBox.current?.focus()}
          />
          <Field
            ref={memoBox}
            testID="transfer-memo"
            label="Memo (optional)"
            value={memo}
            onChangeText={setMemo}
            placeholder="What it is for"
            maxLength={140}
            returnKeyType="done"
          />

          {/* What is wrong, then on to the check. */}
          <ErrorText testID="transfer-error" message={problem} />
          <Button testID="transfer-review" title="Review" onPress={review} />
        </>
      )}
    </Screen>
  );
}

// --- 2. The check before sending --------------------------------------------------------

export function ReviewScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TransferStack>>();
  const send = useRoute<RouteProp<TransferStack, "Review">>().params;
  // One payment key for this check: every press of Send uses the same one.
  const paymentKey = useMemo(() => newPaymentKey(), []);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Send it; the receipt replaces this screen, so Back can't send it again.
  async function confirm() {
    setBusy(true);
    setError(null);
    try {
      const result = await makeTransfer(
        {
          fromAccountId: send.fromAccountId,
          toAccountNumber: send.toAccountNumber,
          amountCents: send.amountCents,
          memo: send.memo,
        },
        paymentKey,
      );
      navigation.replace("Receipt", {
        amountCents: send.amountCents,
        toAccountNumber: send.toAccountNumber,
        fromLabel: send.fromLabel,
        balanceAfterCents: result.fromAccount.balanceCents,
        replayed: result.replayed,
        transferId: result.transfer.id,
      });
    } catch (caught) {
      setError(
        caught instanceof BankError ? caught.message : "The transfer failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      testID="transfer-summary"
      header={
        <Header
          title="Check before sending"
          onBack={() => navigation.goBack()}
        />
      }
    >
      {/* What will happen, line by line. */}
      <Line label="From" value={send.fromLabel} testID="summary-from" />
      <Line label="To" value={send.toAccountNumber} testID="summary-to" />
      <Line
        label="Amount"
        value={money(send.amountCents)}
        testID="summary-amount"
      />
      <Line label="Memo" value={send.memo || "-"} testID="summary-memo" />

      {/* Send, or go back and change something. */}
      <Button
        testID="transfer-confirm"
        title="Send"
        icon={Send}
        busy={busy}
        onPress={confirm}
      />
      <ErrorText testID="transfer-send-error" message={error} />
      <Button
        testID="transfer-back"
        title="Back"
        kind="ghost"
        onPress={() => navigation.goBack()}
      />
    </Screen>
  );
}

// --- 3. The receipt ----------------------------------------------------------------------

export function ReceiptScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<TransferStack>>();
  const receipt = useRoute<RouteProp<TransferStack, "Receipt">>().params;

  return (
    <Screen testID="transfer-receipt">
      {/* The tick, the amount, and where it went. */}
      <View style={styles.okWrap}>
        <View style={styles.ok}>
          <CircleCheck color={colors.up} size={36} />
        </View>
        <Text style={text.big} testID="receipt-amount">
          {money(receipt.amountCents)}
        </Text>
        <Text style={text.lead} testID="receipt-to">
          sent to {receipt.toAccountNumber}
        </Text>
        {receipt.replayed ? (
          <Text style={text.small} testID="receipt-replayed">
            The bank had this payment already: nothing was sent twice.
          </Text>
        ) : null}
      </View>

      {/* From where, and what is left there. */}
      <Line label="From" value={receipt.fromLabel} testID="receipt-from" />
      <Line
        label="New balance"
        value={money(receipt.balanceAfterCents)}
        testID="receipt-from-balance"
      />
      <Line
        label="Transfer id"
        value={receipt.transferId}
        testID="receipt-id"
        small
      />

      {/* Back to a fresh form. */}
      <Button
        testID="transfer-done"
        title="Done"
        onPress={() => navigation.popTo("Transfer")}
      />
    </Screen>
  );
}

// One "label ... value" line of the check and the receipt; a long id in
// smaller type so it fits on one line.
function Line({
  label,
  value,
  testID,
  small,
}: {
  label: string;
  value: string;
  testID: string;
  small?: boolean;
}) {
  return (
    <View style={styles.line}>
      <Text style={text.small}>{label}</Text>
      <Text
        style={[styles.lineValue, small && styles.lineValueSmall]}
        testID={testID}
        selectable
      >
        {value}
      </Text>
    </View>
  );
}

// The account choices, the check's lines and the receipt's tick.
const styles = StyleSheet.create({
  grow: { flex: 1 },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    borderWidth: 1,
    borderColor: colors.lineSolid,
    borderRadius: 12,
    padding: 10,
    marginTop: 8,
  },
  choiceOn: {
    borderColor: colors.violetSoft,
    backgroundColor: colors.violetTint,
  },
  choiceTitle: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.text3,
  },
  radioOn: {
    borderColor: colors.violetSoft,
    backgroundColor: colors.violetSoft,
  },
  line: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  lineValueSmall: { fontFamily: fonts.regular, fontSize: 11 },
  lineValue: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 15,
    flexShrink: 1,
    textAlign: "right",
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
});
