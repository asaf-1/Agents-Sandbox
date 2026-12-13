// Cards: each card drawn as a card, then its lines: Freeze (a switch), Show
// card details (number, expiry and code, asked from the bank only when
// pressed), and what it spent today against its daily limit. An account with
// no card offers one. testIDs as on the website's cards page
// (web/src/pages/CardsPage.tsx).

// React's state, the phone's parts, the drawing parts, and the icons.
import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import {
  CreditCard,
  Eye,
  EyeOff,
  Gauge,
  ShieldAlert,
  Snowflake,
} from "lucide-react-native";
// The bank's calls, the loader, money, the shared parts, the look.
import {
  BankError,
  cardDetails,
  createCard,
  listAccounts,
  listCards,
  setCardStatus,
  type BankCard,
  type BankCardDetails,
} from "../api";
import { useLoad } from "../useLoad";
import { money } from "../money";
import {
  Button,
  Empty,
  ErrorText,
  Header,
  Loading,
  Row,
  Screen,
  Section,
  Toggle,
} from "../components/ui";
import { colors, fonts } from "../theme";

export function CardsScreen() {
  // The cards and the accounts (to offer a card where there is none).
  const { data, error, refreshing, pull, reload } = useLoad(async () => {
    const [{ cards }, { accounts }] = await Promise.all([
      listCards(),
      listAccounts(),
    ]);
    return { cards, accounts };
  });
  // The details asked for, per card; the action on its way; the bank's refusal.
  const [details, setDetails] = useState<Record<string, BankCardDetails>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // Run one action against the bank, then load the cards again.
  async function act(key: string, action: () => Promise<unknown>) {
    setBusy(key);
    setProblem(null);
    try {
      await action();
      await reload();
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(null);
    }
  }

  // Show or hide one card's details.
  async function toggleDetails(card: BankCard) {
    if (details[card.id]) {
      const next = { ...details };
      delete next[card.id];
      setDetails(next);
      return;
    }
    await act(`details-${card.id}`, async () => {
      const got = await cardDetails(card.id);
      setDetails((d) => ({ ...d, [card.id]: got }));
    });
  }

  const withoutCard = data
    ? data.accounts.filter((a) => !data.cards.some((c) => c.accountId === a.id))
    : [];

  return (
    <Screen
      testID="cards-page"
      header={<Header title="Cards" />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="cards-error" message={error ?? problem} />
      {!data ? (
        <Loading testID="cards-loading" />
      ) : data.cards.length === 0 ? (
        // No card yet: one button orders a debit card on the first account.
        <Empty
          testID="cards-empty"
          icon={CreditCard}
          title="No card yet"
          text={`A debit card spends from ${data.accounts[0]?.name ?? "your account"}.`}
        >
          <Button
            testID="cards-issue"
            title="Order a debit card"
            busy={busy === "issue"}
            disabled={!data.accounts[0]}
            onPress={() => act("issue", () => createCard(data.accounts[0].id))}
          />
        </Empty>
      ) : (
        data.cards.map((card) => {
          const frozen = card.status === "frozen";
          const byBank = card.frozenBy === "admin";
          const shown = details[card.id];
          return (
            <View key={card.id} testID={`card-${card.id}`}>
              <CardPicture card={card} />

              {/* Freeze: the customer's own switch; a card the bank froze stays
                  frozen until support lifts it. */}
              <Row
                icon={Snowflake}
                title="Freeze card"
                subtitle={
                  byBank
                    ? "Frozen by the bank: ask support"
                    : frozen
                      ? "Frozen: payments are refused"
                      : "Stops new payments at once"
                }
                right={
                  <Toggle
                    testID={`card-freeze-${card.id}`}
                    label="Freeze card"
                    value={frozen}
                    disabled={byBank || busy === `freeze-${card.id}`}
                    onChange={(next) =>
                      act(`freeze-${card.id}`, () =>
                        setCardStatus(card.id, next ? "frozen" : "active"),
                      )
                    }
                  />
                }
              />
              {byBank ? (
                <View style={styles.bankNoteRow}>
                  <ShieldAlert color={colors.down} size={16} />
                  <Text
                    style={styles.bankNote}
                    testID={`card-bank-frozen-${card.id}`}
                  >
                    The bank froze this card.
                  </Text>
                </View>
              ) : null}

              {/* Details, from the bank only when asked. */}
              <Row
                testID={`card-details-${card.id}`}
                icon={shown ? EyeOff : Eye}
                title={shown ? "Hide card details" : "Show card details"}
                subtitle={shown ? undefined : "Number, expiry and code"}
                onPress={() => void toggleDetails(card)}
                chevron
              />
              {shown ? (
                <View
                  style={styles.details}
                  testID={`card-details-panel-${card.id}`}
                >
                  <Detail
                    label="Number"
                    value={shown.number}
                    testID={`card-number-${card.id}`}
                  />
                  <Detail
                    label="Expires"
                    value={shown.expires}
                    testID={`card-expires-${card.id}`}
                  />
                  <Detail
                    label="Code"
                    value={shown.cvv}
                    testID={`card-cvv-${card.id}`}
                  />
                </View>
              ) : null}

              {/* Today's spending against the daily limit. */}
              <Row
                testID={`card-spent-${card.id}`}
                icon={Gauge}
                title="Spent today"
                subtitle={`${money(card.spentTodayCents)} of ${money(card.limitCents)} daily limit`}
                wrapSubtitle
              />
            </View>
          );
        })
      )}

      {/* An account with no card can get one. */}
      {data && data.cards.length > 0 && withoutCard.length > 0 ? (
        <>
          <Section>Get a card</Section>
          {withoutCard.map((a) => (
            <Button
              key={a.id}
              testID={`card-get-${a.id}`}
              title={`Get a card for ${a.name}`}
              kind="ghost"
              busy={busy === `get-${a.id}`}
              onPress={() => act(`get-${a.id}`, () => createCard(a.id))}
            />
          ))}
        </>
      ) : null}
    </Screen>
  );
}

// The card itself: the brand's violet-to-cyan, grey when frozen.
function CardPicture({ card }: { card: BankCard }) {
  const frozen = card.status === "frozen";
  // The card's measured size: the colour is drawn at exactly that size, so it
  // never squeezes or cuts the card on any screen.
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  return (
    <View
      style={styles.card}
      testID={`card-masked-${card.id}`}
      onLayout={(e) =>
        setSize({
          w: e.nativeEvent.layout.width,
          h: e.nativeEvent.layout.height,
        })
      }
    >
      {size ? (
        <Svg width={size.w} height={size.h} style={styles.cardColour}>
          <Defs>
            <LinearGradient id="brand" x1="0" y1="0" x2="1" y2="1">
              <Stop offset="0" stopColor={frozen ? "#6b7280" : "#a78bfa"} />
              <Stop offset="1" stopColor={frozen ? "#374151" : "#22d3ee"} />
            </LinearGradient>
          </Defs>
          <Rect width={size.w} height={size.h} rx={18} fill="url(#brand)" />
        </Svg>
      ) : null}
      <View style={styles.cardTop}>
        <Text style={styles.cardSmall}>Sandbox Bank</Text>
        <Text style={styles.cardSmall} testID={`card-status-${card.id}`}>
          {frozen ? "FROZEN" : "DEBIT"}
        </Text>
      </View>
      <Text style={styles.cardNumber}>•••• •••• •••• {card.last4}</Text>
      <View style={styles.cardTop}>
        <Text style={styles.cardSmall}>{card.accountName}</Text>
        <Text style={styles.cardSmall}>{card.expires}</Text>
      </View>
    </View>
  );
}

// One line of the details.
function Detail({
  label,
  value,
  testID,
}: {
  label: string;
  value: string;
  testID: string;
}) {
  return (
    <View style={styles.detail}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} testID={testID} selectable>
        {value}
      </Text>
    </View>
  );
}

// The card's shape and text, the details panel, and the bank's note.
const styles = StyleSheet.create({
  card: {
    width: "100%",
    aspectRatio: 1.586,
    borderRadius: 18,
    padding: 18,
    justifyContent: "space-between",
    overflow: "hidden",
    marginTop: 6,
    marginBottom: 8,
  },
  cardColour: { position: "absolute", top: 0, left: 0 },
  cardTop: { flexDirection: "row", justifyContent: "space-between" },
  cardSmall: { color: "#06080f", fontFamily: fonts.semibold, fontSize: 14 },
  cardNumber: {
    color: "#06080f",
    fontFamily: fonts.displaySemi,
    fontSize: 20,
    letterSpacing: 2,
  },
  details: {
    backgroundColor: colors.surface,
    borderRadius: 12,
    padding: 12,
    marginVertical: 8,
    gap: 8,
  },
  detail: { flexDirection: "row", justifyContent: "space-between", gap: 12 },
  detailLabel: { color: colors.text3, fontFamily: fonts.regular, fontSize: 14 },
  detailValue: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  bankNoteRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: 6,
  },
  bankNote: { color: colors.down, fontFamily: fonts.regular, fontSize: 13 },
});
