// Insights: where the money went this month, from the bank's Insights
// service: spending by type (with a bar each), money in and out, this month
// against last, and the top payees; for every account or one. When the
// service can't answer, it says why. testIDs as on the website's Insights
// page (web/src/pages/InsightsPage.tsx).

// React's state, the phone's parts, navigation, and the icons.
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { ChartPie, UserRound } from "lucide-react-native";
// The bank's call, the loader, money, the shared parts, the look.
import { getInsights } from "../moneyApi";
import { useLoad } from "../useLoad";
import { money, monthName, signed } from "../money";
import {
  Button,
  Choice,
  Empty,
  ErrorText,
  Header,
  Line,
  Loading,
  Row,
  Screen,
  Section,
  text,
} from "../components/ui";
import { colors, fonts } from "../theme";

export function InsightsScreen() {
  const navigation = useNavigation();
  // Which account: every one ("all"), or one by id.
  const [account, setAccount] = useState("all");
  const { data, error, refreshing, pull, reload } = useLoad(() =>
    getInsights(account),
  );

  // Pick an account; the bank is asked again once the screen has it.
  function choose(id: string) {
    setAccount(id);
  }
  const firstRun = useRef(true);
  useEffect(() => {
    if (firstRun.current) {
      firstRun.current = false;
      return;
    }
    void reload();
  }, [account, reload]);

  const insights = data?.insights;
  const biggest = insights
    ? Math.max(1, ...insights.types.map((t) => t.thisMonthCents))
    : 1;

  return (
    <Screen
      testID="insights-page"
      header={<Header title="Insights" onBack={() => navigation.goBack()} />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="insights-error" message={error} />
      {!data ? (
        <Loading testID="insights-loading" />
      ) : (
        <>
          {/* Every account, or one. */}
          <Choice
            testID="insights-account-all"
            chosen={account === "all"}
            title="Every account"
            onPress={() => choose("all")}
          />
          {data.accounts.map((a) => (
            <Choice
              key={a.id}
              testID={`insights-account-${a.id}`}
              chosen={account === a.id}
              title={a.name}
              subtitle={a.number}
              onPress={() => choose(a.id)}
            />
          ))}

          {!data.available || !insights ? (
            // The service can't answer: say why, and offer to try again.
            <Empty
              testID="insights-unavailable"
              icon={ChartPie}
              title="Insights can't answer right now"
              text={data.message ?? "Try again in a moment."}
            >
              <Button
                testID="insights-retry"
                title="Try again"
                kind="ghost"
                onPress={() => void reload()}
              />
            </Empty>
          ) : (
            <>
              {/* Spending this month, by type. */}
              <Section>{`Spending in ${monthName(insights.month)}`}</Section>
              <Text style={text.big} testID="insights-total">
                {money(insights.spentCents)}
              </Text>
              {insights.types.map((t) => (
                <View
                  key={t.type}
                  testID={`insights-type-${t.type}`}
                  style={styles.type}
                >
                  <View style={styles.typeTop}>
                    <Text style={styles.typeName}>{t.label}</Text>
                    <Text
                      style={styles.typeAmount}
                      testID={`insights-type-amount-${t.type}`}
                    >
                      {money(t.thisMonthCents)}
                    </Text>
                  </View>
                  <View style={styles.track}>
                    <View
                      style={[
                        styles.bar,
                        { width: `${(t.thisMonthCents / biggest) * 100}%` },
                      ]}
                    />
                  </View>
                </View>
              ))}

              {/* Money in and out. */}
              <Section>Money in and out</Section>
              <Line
                label="In"
                value={money(insights.moneyInCents)}
                testID="insights-in"
              />
              <Line
                label="Out"
                value={money(insights.moneyOutCents)}
                testID="insights-out"
              />
              <Line
                label="Left over"
                value={signed(insights.moneyInCents - insights.moneyOutCents)}
                testID="insights-net"
              />

              {/* Against last month. */}
              <Section>{`Against ${insights.lastMonth}`}</Section>
              {insights.types.map((t) => (
                <Line
                  key={t.type}
                  label={t.label}
                  value={`${signed(t.changeCents)} (was ${money(t.lastMonthCents)})`}
                  testID={`insights-change-${t.type}`}
                />
              ))}

              {/* Where it went. */}
              <Section>Top payees</Section>
              {insights.topPayees.length === 0 ? (
                <Text style={text.small} testID="insights-payees-empty">
                  No payees this month.
                </Text>
              ) : (
                insights.topPayees.map((p) => (
                  <Row
                    key={p.name}
                    testID={`insights-payee-${p.name}`}
                    icon={UserRound}
                    title={p.name}
                    subtitle={`${p.payments} ${p.payments === 1 ? "payment" : "payments"}`}
                    right={
                      <Text style={styles.typeAmount}>
                        {money(p.spentCents)}
                      </Text>
                    }
                  />
                ))
              )}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

// Each type's line and bar.
const styles = StyleSheet.create({
  type: { marginTop: 12 },
  typeTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginBottom: 6,
  },
  typeName: { color: colors.text, fontFamily: fonts.medium, fontSize: 15 },
  typeAmount: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surfaceSolid },
  bar: { height: 8, borderRadius: 4, backgroundColor: colors.violetSoft },
});
