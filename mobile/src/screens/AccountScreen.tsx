// One account: its number, its balance, and its history, newest first. Pull
// down to refresh; "Show older" loads the next page. testIDs as on the
// website's account page (web/src/pages/BankAccountPage.tsx).

// React's state, navigation and the route's account id.
import { useState } from "react";
import { Text } from "react-native";
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import { ReceiptText } from "lucide-react-native";
// The bank's calls, the loader, money, and the shared parts.
import { listAccounts, listTransactions, type MoneyTransaction } from "../api";
import { useLoad } from "../useLoad";
import { money } from "../money";
import {
  Button,
  Empty,
  ErrorText,
  Header,
  Loading,
  Screen,
  Section,
  text,
} from "../components/ui";
import { HistoryRow } from "./HomeScreen";
import type { HomeStack } from "../navigation";

export function AccountScreen() {
  const navigation = useNavigation();
  const { accountId } = useRoute<RouteProp<HomeStack, "Account">>().params;
  // Older pages loaded on top of the first one, and whether one is loading.
  const [older, setOlder] = useState<{
    lines: MoneyTransaction[];
    page: number;
  } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);

  // The account (from the list, which carries its balance) and page 1.
  const { data, error, refreshing, pull } = useLoad(async () => {
    const [{ accounts }, first] = await Promise.all([
      listAccounts(),
      listTransactions(accountId, 1),
    ]);
    setOlder(null);
    return { account: accounts.find((a) => a.id === accountId) ?? null, first };
  });

  // The next page, added under what is shown.
  async function showOlder() {
    if (!data) return;
    setLoadingMore(true);
    try {
      const page = (older?.page ?? 1) + 1;
      const next = await listTransactions(accountId, page);
      setOlder({
        lines: [...(older?.lines ?? []), ...next.transactions],
        page,
      });
    } finally {
      setLoadingMore(false);
    }
  }

  const lines = data
    ? [...data.first.transactions, ...(older?.lines ?? [])]
    : [];
  const page = older?.page ?? 1;
  const account = data?.account;

  return (
    <Screen
      testID="account-page"
      header={
        <Header
          title={account?.name ?? "Account"}
          onBack={() => navigation.goBack()}
        />
      }
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="account-error" message={error} />
      {!data ? (
        <Loading testID="account-loading" />
      ) : !account ? (
        <Empty
          testID="account-not-found"
          icon={ReceiptText}
          title="No such account"
          text="It isn't one of yours, or it was closed."
        />
      ) : (
        <>
          {/* Which account, and what is in it. */}
          <Text style={text.small} testID="account-number">
            {account.number}
          </Text>
          <Text style={text.big} testID="account-balance">
            {money(account.balanceCents)}
          </Text>

          {/* Its history, newest first, then older pages on request. */}
          <Section>Transactions</Section>
          {lines.length === 0 ? (
            <Empty
              testID="history-empty"
              icon={ReceiptText}
              title="No transactions yet"
              text="Money in and out of this account shows here."
            />
          ) : (
            lines.map((line) => <HistoryRow key={line.id} line={line} />)
          )}
          <Text style={[text.small, { marginTop: 12 }]} testID="history-count">
            {lines.length} of {data.first.total} shown
          </Text>
          {page < data.first.totalPages ? (
            <Button
              testID="history-next"
              title="Show older"
              kind="ghost"
              busy={loadingMore}
              onPress={showOlder}
            />
          ) : null}
        </>
      )}
    </Screen>
  );
}
