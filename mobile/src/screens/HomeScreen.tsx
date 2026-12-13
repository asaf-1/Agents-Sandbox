// Home: "Hi, <first name>", the bell with the unread count, the total, each
// account (opens its history), and the latest activity. Pull down to refresh;
// it also refreshes each time it comes back into view. testIDs as on the
// website's Bank page (web/src/pages/BankPage.tsx).

// The phone's parts, navigation, and the icons.
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bell,
  CirclePlus,
  HandCoins,
  Landmark,
  PiggyBank,
  ReceiptText,
  RefreshCw,
  Wallet,
  type LucideIcon,
} from "lucide-react-native";
// The bank's calls, the signed-in customer, money, the shared parts, the look.
import {
  listAccounts,
  listNotifications,
  recentActivity,
  type MoneyTransaction,
} from "../api";
import { useSession } from "../session";
import { useLoad } from "../useLoad";
import { shortDay, signed, money } from "../money";
import {
  Amount,
  Empty,
  ErrorText,
  Header,
  Loading,
  Row,
  Screen,
  Section,
  text,
} from "../components/ui";
import { colors, fonts } from "../theme";
import type { HomeStack } from "../navigation";

// The icon for each kind of history line, each its own drawing.
export const KIND_ICONS: Record<string, LucideIcon> = {
  transfer_out: ArrowUpRight,
  transfer_in: ArrowDownLeft,
  deposit: CirclePlus,
  opening: Landmark,
  loan_disbursement: HandCoins,
};

// The icon for each kind of account.
export const ACCOUNT_ICONS: Record<string, LucideIcon> = {
  checking: Wallet,
  savings: PiggyBank,
};

// One history line: what it was, when, and the amount (green when money came in).
export function HistoryRow({ line }: { line: MoneyTransaction }) {
  return (
    <Row
      testID={`activity-row-${line.id}`}
      icon={KIND_ICONS[line.kind] ?? ReceiptText}
      title={line.memo || line.description}
      subtitle={
        line.memo && line.memo !== line.description
          ? `${line.description} · ${shortDay(line.createdAt)}`
          : shortDay(line.createdAt)
      }
      right={
        <Amount
          testID={`activity-amount-${line.id}`}
          cents={line.amountCents}
          text={signed(line.amountCents)}
        />
      }
    />
  );
}

export function HomeScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<HomeStack>>();
  const { account } = useSession();
  // The accounts, the latest lines and the unread count, all at once.
  const { data, error, refreshing, pull } = useLoad(async () => {
    const [accounts, activity, notes] = await Promise.all([
      listAccounts(),
      recentActivity(),
      listNotifications(),
    ]);
    return {
      ...accounts,
      lines: activity.transactions.slice(0, 5),
      unread: notes.unread,
    };
  });
  const firstName = account.user.fullName.split(" ")[0];

  // The bell, with a red count when something is unread.
  const bell = (
    <Pressable
      testID="home-notifications"
      accessibilityRole="button"
      accessibilityLabel={`Notifications${data?.unread ? `, ${data.unread} unread` : ""}`}
      onPress={() => navigation.navigate("Notifications")}
      style={styles.bell}
    >
      <Bell color={colors.text} size={22} />
      {data?.unread ? (
        <View style={styles.count}>
          <Text style={styles.countText} testID="home-unread">
            {data.unread}
          </Text>
        </View>
      ) : null}
    </Pressable>
  );

  return (
    <Screen
      testID="home-page"
      header={
        <Header
          title={`Hi, ${firstName}`}
          titleTestID="home-greeting"
          right={bell}
        />
      }
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="bank-error" message={error} />
      {!data ? (
        <Loading testID="home-loading" />
      ) : (
        <>
          {/* How to refresh, said where it happens. */}
          <View style={styles.pullHint}>
            <RefreshCw color={colors.text3} size={14} />
            <Text style={text.small}>Pull down to refresh</Text>
          </View>

          {/* The total of every account. */}
          <Text style={[text.lead, styles.totalLabel]}>Total balance</Text>
          <Text style={text.big} testID="bank-total">
            {money(data.totalCents)}
          </Text>
          <Text style={text.small}>
            {data.accounts.length}{" "}
            {data.accounts.length === 1 ? "account" : "accounts"}
          </Text>

          {/* Each account: a line that opens its history. Its number is never
              cut short, even with big text. */}
          <Section>Accounts</Section>
          {data.accounts.map((a) => (
            <Row
              key={a.id}
              testID={`bank-account-${a.id}`}
              icon={ACCOUNT_ICONS[a.kind] ?? Landmark}
              title={a.name}
              subtitle={a.number}
              wrapSubtitle
              chevron
              accessibilityLabel={`${a.name}, ${a.number}, ${money(a.balanceCents)}`}
              onPress={() =>
                navigation.navigate("Account", { accountId: a.id })
              }
              right={
                <Amount
                  testID={`account-balance-${a.id}`}
                  cents={0}
                  text={money(a.balanceCents)}
                />
              }
            />
          ))}

          {/* The latest five lines across the accounts. */}
          <Section>Recent activity</Section>
          {data.lines.length === 0 ? (
            <Empty
              testID="bank-activity-empty"
              icon={ReceiptText}
              title="Nothing yet"
              text="Transfers, deposits and payments show here."
            />
          ) : (
            data.lines.map((line) => <HistoryRow key={line.id} line={line} />)
          )}
        </>
      )}
    </Screen>
  );
}

// The bell and its count, and the space over the total.
const styles = StyleSheet.create({
  bell: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  count: {
    position: "absolute",
    top: 6,
    right: 6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.down,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  countText: { color: "#fff", fontFamily: fonts.bold, fontSize: 11 },
  totalLabel: { marginTop: 6 },
  pullHint: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 2,
  },
});
