// Reports: how the tests have been doing in a period. Triage (TriageScreen.tsx)
// reads the same answer and shares the four filters here.

import { StyleSheet, View } from "react-native";
import type { Report, ReportPoint } from "../api";
import { labelOf } from "../catalog";
import { Bars, LineChart, SplitBar, StackChart } from "../components/charts";
import {
  Empty,
  Heading,
  Lede,
  Loading,
  Page,
  Screen,
  Tiles,
} from "../components/ui";
import { Select } from "../components/sheets";
import { useLoad } from "../hooks";
import { clock, count, percent } from "../runs";
import { loadReport, useRunner, wentWrong } from "../store";
import { OUTCOME_CHOICES } from "./HistoryScreen";

const PERIODS = [
  { value: "1d", label: "Last 24 hours" },
  { value: "7d", label: "Last 7 days" },
  { value: "14d", label: "Last 14 days" },
];

// A flow's name by its id; the id itself when it has left the catalogue.
function useFlowName(): (id: string) => string {
  const flows = useRunner((state) => state.flows);
  return (id) => {
    const flow = flows.find((one) => one.id === id);
    return flow ? labelOf(flow) : id;
  };
}

// The four filters: the period, what ran, who started it, and how it ended.
export function ReportFilters() {
  const filters = useRunner((state) => state.reportFilters);
  const options = useRunner((state) => state.report?.options);
  const flowName = useFlowName();
  const change = (next: Partial<typeof filters>) =>
    void loadReport(next).catch(wentWrong);
  return (
    <View style={styles.filters}>
      <View style={styles.two}>
        <Select
          testID="report-window"
          title="Period"
          groups={[{ options: PERIODS }]}
          value={filters.window}
          onChange={(window) => change({ window })}
          marked={false}
          style={styles.half}
        />
        <Select
          testID="report-flow"
          title="Flow"
          groups={[
            {
              options: [
                { value: "", label: "Every flow" },
                ...(options?.flows ?? []).map((id) => ({
                  value: id,
                  label: flowName(id),
                })),
              ],
            },
          ]}
          value={filters.flow}
          onChange={(flow) => change({ flow })}
          style={styles.half}
        />
      </View>
      <View style={styles.two}>
        <Select
          testID="report-actor"
          title="Started by"
          groups={[
            {
              options: [
                { value: "", label: "Anyone" },
                ...(options?.actors ?? []).map((name) => ({
                  value: name,
                  label: name,
                })),
              ],
            },
          ]}
          value={filters.actor}
          onChange={(actor) => change({ actor })}
          style={styles.half}
        />
        <Select
          testID="report-outcome"
          title="Outcome"
          groups={[
            {
              options: OUTCOME_CHOICES.filter((one) => one.value !== "active"),
            },
          ]}
          value={filters.outcome}
          onChange={(outcome) => change({ outcome })}
          style={styles.half}
        />
      </View>
    </View>
  );
}

// The kinds of failure, the most common first.
export function kindsOf(report: Report) {
  return [...report.categories]
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .map((kind) => ({ name: kind.label, value: kind.count }));
}

export function ReportsScreen() {
  const report = useRunner((state) => state.report);
  const { refreshing, refresh } = useLoad(() => loadReport());
  return (
    <Screen
      title="Reports"
      testID="panel-reports"
      logo
      onRefresh={refresh}
      refreshing={refreshing}
    >
      <Page testID="reports-page" refreshing={refreshing} onRefresh={refresh}>
        <ReportFilters />
        {report ? <Numbers report={report} /> : <Loading />}
      </Page>
    </Screen>
  );
}

// Everything under the filters.
function Numbers({ report }: { report: Report }) {
  const flowName = useFlowName();
  const { summary, series } = report;
  const { outcomes, tests } = summary;
  const ran = tests.passed + tests.failed + tests.flaky + tests.skipped;
  const failures = report.categories.reduce((sum, one) => sum + one.count, 0);
  // "RBAC #8, 13 Dec", at the start of every sentence a chart reads out.
  const runWords = (point: ReportPoint) =>
    `${flowName(point.flowId)} #${point.runNumber}, ${new Date(
      point.at,
    ).toLocaleDateString(undefined, { day: "numeric", month: "short" })}`;
  const withTests = series.filter(
    (point) => point.passed + point.failed + point.flaky + point.skipped > 0,
  );
  const parts = (
    of: Record<"passed" | "failed" | "flaky" | "skipped", number>,
  ) => [
    { name: "Passed", value: of.passed, tone: "ok" as const },
    { name: "Failed", value: of.failed, tone: "bad" as const },
    { name: "Flaky", value: of.flaky, tone: "warn" as const },
    { name: "Skipped", value: of.skipped, tone: "infra" as const },
  ];
  return (
    <View>
      <Tiles
        items={[
          {
            name: "Runs passed",
            value: percent(summary.passRate),
            note: summary.rated
              ? `${outcomes.passed} of ${summary.rated} with a verdict`
              : "No run reached a verdict yet",
            testID: "report-pass-rate",
          },
          {
            name: "Runs",
            value: String(summary.runs),
            note:
              [
                outcomes.failed ? `${outcomes.failed} with failures` : "",
                outcomes.infra ? `${outcomes.infra} pipeline problems` : "",
                outcomes.cancelled ? `${outcomes.cancelled} cancelled` : "",
              ]
                .filter(Boolean)
                .join(", ") ||
              (summary.runs ? "All of them passed" : "None in this period"),
            testID: "report-runs",
          },
          {
            name: "Tests run",
            value: ran.toLocaleString("en-US"),
            note: ran
              ? `${percent(summary.testPassRate)} passed, ${tests.flaky} flaky`
              : "No results files in this period",
            testID: "report-tests",
          },
          {
            name: "Average run",
            value:
              summary.averageSeconds === null
                ? "—"
                : clock(summary.averageSeconds),
            note: "Start to finish",
            testID: "report-duration",
          },
        ]}
      />

      <Heading title="Test results" />
      {ran ? (
        <SplitBar parts={parts(tests)} />
      ) : (
        <Empty>No results files in this period.</Empty>
      )}

      <Heading
        title="Why tests failed"
        note={failures ? count(failures, "failure", "failures") : ""}
      />
      <Bars
        testID="chart-categories"
        items={kindsOf(report)}
        empty="No failed tests in this period."
      />

      <Heading title="Pass rate, run by run" />
      <Lede>The share of tests that passed in each run.</Lede>
      <LineChart
        testID="chart-pass-rate"
        tone="ok"
        unit="%"
        most={100}
        points={series.flatMap((point) =>
          point.passRate === null
            ? []
            : [
                {
                  value: point.passRate,
                  words: `${runWords(point)}: ${point.passRate}% passed`,
                },
              ],
        )}
        empty="No run in this period has a results file to read."
      />

      <Heading title="Tests per run" />
      <Lede>How many tests each run had, and how they ended.</Lede>
      <StackChart
        testID="chart-tests"
        runs={withTests.map((point) => ({
          parts: parts(point),
          words: `${runWords(point)}: ${point.passed} passed, ${point.failed} failed, ${point.flaky} flaky, ${point.skipped} skipped`,
        }))}
        empty="No results files in this period."
      />

      <Heading title="How long runs took" />
      <Lede>Start to finish, in minutes.</Lede>
      <LineChart
        testID="chart-duration"
        tone="info"
        unit="m"
        points={series.flatMap((point) => {
          if (point.seconds === null || point.outcome === "cancelled")
            return [];
          const minutes = Math.round(point.seconds / 6) / 10;
          return [
            {
              value: minutes,
              words: `${runWords(point)}: ${minutes} minutes`,
            },
          ];
        })}
        empty="No finished run in this period."
      />

      <Heading title="Failures by flow" />
      <Bars
        testID="chart-flows"
        items={report.failuresByFlow.map((one) => ({
          name: flowName(one.flowId),
          value: one.count,
        }))}
        empty="No failed tests in this period."
      />
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { gap: 8, marginBottom: 14 },
  two: { flexDirection: "row", gap: 8 },
  half: { flex: 1 },
});
