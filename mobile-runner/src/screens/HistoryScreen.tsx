// History: every run, newest first, found by name, person, number or outcome.
// A run that is going counts its time up.

import { useEffect, useState } from "react";
import { FlatList, StyleSheet, View } from "react-native";
import type { RouteProp } from "@react-navigation/native";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import {
  Button,
  Empty,
  Lede,
  Loading,
  Screen,
  SearchBox,
  usePull,
} from "../components/ui";
import { Select } from "../components/sheets";
import { RunRow } from "../components/rows";
import { useLoad, useTick } from "../hooks";
import { count, isActive, requesterOf, titleOf } from "../runs";
import { loadRuns, nameOf, useRunner } from "../store";
import { MAX_WIDTH } from "../theme";
import type { Tabs } from "../navigation";

// How runs end, in the words of the runner's page. "active" is still going.
export const OUTCOME_CHOICES = [
  { value: "", label: "All runs" },
  { value: "active", label: "Still running" },
  { value: "passed", label: "Passed" },
  { value: "failed", label: "Test failures" },
  { value: "infra", label: "Pipeline problems" },
  { value: "cancelled", label: "Cancelled" },
];

export function HistoryScreen({
  route,
}: {
  route: RouteProp<Tabs, "History">;
}) {
  const nav = useNavigation<BottomTabNavigationProp<Tabs>>();
  const runs = useRunner((state) => state.runs);
  const flows = useRunner((state) => state.flows);
  const { refreshing, refresh } = useLoad(loadRuns);
  const pull = usePull(refreshing, refresh);
  const [typed, setTyped] = useState("");
  const [outcome, setOutcome] = useState("");

  // Opened from a Dashboard number or the running line: with its filter on.
  const asked = route.params?.filter;
  useEffect(() => {
    if (asked === undefined) return;
    setOutcome(asked);
    setTyped("");
    nav.setParams({ filter: undefined });
  }, [asked, nav]);

  const wanted = typed.trim().toLowerCase();
  const shown = (runs ?? []).filter(
    (run) =>
      (!outcome ||
        (outcome === "active" ? isActive(run) : run.outcome === outcome)) &&
      (!wanted ||
        [
          nameOf(flows, run),
          titleOf(run),
          requesterOf(run),
          `#${run.runNumber}`,
        ]
          .join(" ")
          .toLowerCase()
          .includes(wanted)),
  );
  useTick(useIsFocused() && shown.some(isActive));
  const all = count(runs?.length ?? 0, "run", "runs");
  return (
    <Screen
      title="History"
      testID="panel-history"
      logo
      onRefresh={refresh}
      refreshing={refreshing}
    >
      <FlatList
        testID="history-list"
        data={shown}
        // Off for the same reason as on Run (RunScreen.tsx): a list that shrinks
        // at once must not lose lines.
        removeClippedSubviews={false}
        {...pull}
        keyExtractor={(run) => String(run.id)}
        renderItem={({ item }) => (
          <View style={styles.column}>
            <RunRow run={item} />
          </View>
        )}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={[styles.column, styles.filters]}>
            <SearchBox
              testID="history-search"
              value={typed}
              onChange={setTyped}
              placeholder="Flow or person…"
            />
            <Select
              testID="history-filter"
              title="Outcome"
              groups={[{ options: OUTCOME_CHOICES }]}
              value={outcome}
              onChange={setOutcome}
            />
            {runs ? (
              <Lede testID="history-count">
                {shown.length === runs.length
                  ? `${all}, newest first`
                  : `${shown.length} of ${all}`}
              </Lede>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          runs === null ? (
            <Loading />
          ) : (
            <View style={styles.column}>
              <Empty testID="history-empty">
                {runs.length
                  ? "No runs match."
                  : "No runs yet. Start one from the Run tab."}
              </Empty>
              {runs.length ? (
                <Button
                  testID="history-clear"
                  title="Clear the filters"
                  onPress={() => {
                    setTyped("");
                    setOutcome("");
                  }}
                />
              ) : null}
            </View>
          )
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { paddingTop: 4, paddingBottom: 28 },
  column: {
    width: "100%",
    maxWidth: MAX_WIDTH,
    alignSelf: "center",
    paddingHorizontal: 16,
  },
  filters: { gap: 8, paddingBottom: 8 },
});
