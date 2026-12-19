// The Dashboard: how recent runs went, the three usual suites, and the latest
// runs. Every number opens the screen behind it.

import { View } from "react-native";
import {
  Empty,
  Heading,
  Loading,
  Page,
  Rows,
  Screen,
  Tiles,
  useNav,
} from "../components/ui";
import { FlowRow, RunRow } from "../components/rows";
import { useLoad } from "../hooks";
import { isActive, percent } from "../runs";
import { loadDashboard, loadRuns, useRunner } from "../store";

// The suites people run most, one tap away.
const USUAL = ["group-smoke", "group-sanity", "group-regression"];

export function DashboardScreen() {
  const nav = useNav();
  const dashboard = useRunner((state) => state.dashboard);
  const flows = useRunner((state) => state.flows);
  const runs = useRunner((state) => state.runs);
  const { refreshing, refresh } = useLoad(() =>
    Promise.all([loadDashboard(), loadRuns()]),
  );
  const open = (screen: "Run" | "History" | "Reports", filter?: string) =>
    screen === "History"
      ? nav.navigate("Tabs", { screen, params: { filter: filter ?? "" } })
      : nav.navigate("Tabs", { screen });

  const stats = dashboard?.stats;
  const kinds = dashboard?.flows.byKind ?? {};
  const going = (runs ?? []).filter(isActive).length;
  // "11 failed, 1 cancelled", without the zeros.
  const bad = stats
    ? [
        stats.failed ? `${stats.failed} failed` : "",
        stats.infra ? `${stats.infra} pipeline problems` : "",
        stats.cancelled ? `${stats.cancelled} cancelled` : "",
      ]
        .filter(Boolean)
        .join(", ")
    : "";
  return (
    <Screen
      title="Dashboard"
      testID="panel-dashboard"
      back={false}
      logo
      onRefresh={refresh}
      refreshing={refreshing}
    >
      <Page testID="dashboard-page" refreshing={refreshing} onRefresh={refresh}>
        {!stats || !runs ? (
          <Loading />
        ) : (
          <View>
            <Tiles
              items={[
                {
                  name: "Runs",
                  value: String(stats.total),
                  note: bad || "None failed",
                  testID: "tile-total",
                  onPress: () => open("History"),
                },
                {
                  name: "Passed",
                  value: percent(stats.successRate),
                  note: `${stats.passed} of ${stats.rated} with a verdict`,
                  testID: "tile-success",
                  onPress: () => open("Reports"),
                },
                {
                  name: "Running now",
                  value: String(going),
                  note: going ? "Tap to watch" : "Nothing is running",
                  testID: "tile-active",
                  onPress: () => open("History", going ? "active" : ""),
                },
                {
                  name: "Things to run",
                  value: String(dashboard.flows.total),
                  note: `${kinds.group ?? 0} suites, ${kinds.spec ?? 0} pages, ${kinds.suite ?? 0} checks`,
                  testID: "tile-flows",
                  onPress: () => open("Run"),
                },
              ]}
            />
            <Heading
              title="Run a suite"
              link={`All ${kinds.group ?? ""} suites`}
              linkTestID="all-suites"
              onLink={() => open("Run")}
            />
            <Rows>
              {USUAL.map((id) => flows.find((flow) => flow.id === id)).map(
                (flow) => (flow ? <FlowRow key={flow.id} flow={flow} /> : null),
              )}
            </Rows>
            <Heading
              title="Recent runs"
              link="All runs"
              linkTestID="all-runs"
              onLink={() => open("History")}
            />
            {runs.length ? (
              <Rows>
                {runs.slice(0, 5).map((run) => (
                  <RunRow key={run.id} run={run} />
                ))}
              </Rows>
            ) : (
              <Empty>No runs yet. Start one from the Run tab.</Empty>
            )}
          </View>
        )}
      </Page>
    </Screen>
  );
}
