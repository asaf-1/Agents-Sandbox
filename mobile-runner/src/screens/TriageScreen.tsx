// Triage: what keeps failing, what is flaky, and what each failure most likely
// is. Each line opens in place. The same answer and filters as Reports; the
// downloads are on the runner's website.

import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import type { Report } from "../api";
import { Bars } from "../components/charts";
import {
  Empty,
  Heading,
  Lede,
  Loading,
  Page,
  Screen,
  Tag,
} from "../components/ui";
import { Icon } from "../icons";
import { useLoad } from "../hooks";
import { ago, count } from "../runs";
import { loadReport, useRunner } from "../store";
import { fonts, toneColor, useColors, type Tone } from "../theme";
import { kindsOf, ReportFilters } from "./ReportsScreen";
import { ErrorBox } from "./RunViewScreen";

export function TriageScreen() {
  const report = useRunner((state) => state.report);
  const { refreshing, refresh } = useLoad(() => loadReport());
  return (
    <Screen
      title="Triage"
      testID="panel-triage"
      logo
      onRefresh={refresh}
      refreshing={refreshing}
    >
      <Page testID="triage-page" refreshing={refreshing} onRefresh={refresh}>
        <ReportFilters />
        {report ? <Findings report={report} /> : <Loading />}
      </Page>
    </Screen>
  );
}

// Everything under the filters.
function Findings({ report }: { report: Report }) {
  // Where to look, by kind of failure.
  const fixes = new Map(report.categories.map((one) => [one.id, one.fix]));
  return (
    <View>
      <Heading title="Kinds of failure" />
      <Bars
        testID="triage-categories"
        items={kindsOf(report)}
        empty="No test failed in this period."
      />

      <Heading
        title="Failing most often"
        note={count(report.mostFailing.length, "test", "tests")}
      />
      <Lede>
        Open one to read its error and the known problems it looks like.
      </Lede>
      {report.mostFailing.map((test, index) => (
        <Finding
          key={`${test.file}:${test.line}:${test.title}`}
          testID={`triage-failing-${index}`}
          number={test.runsFailed}
          tone="bad"
          title={test.title}
          sub={`${test.categoryLabel} · failed in ${count(test.runsFailed, "run", "runs")} · last ${ago(test.lastAt)}`}
        >
          <Where text={`${test.file}:${test.line}`} />
          <ErrorBox text={test.message} />
          {fixes.get(test.category) ? (
            <Words lead="Where to look: " text={fixes.get(test.category)!} />
          ) : null}
          <Words lead="Similar known problems" text="" />
          {test.similar.length ? (
            test.similar.map((known) => <Known key={known.id} known={known} />)
          ) : (
            <Lede>Nothing in the notes matches this one.</Lede>
          )}
        </Finding>
      ))}
      {report.mostFailing.length ? null : (
        <Empty>No test failed in this period.</Empty>
      )}

      <Heading
        title="Flaky"
        note={count(report.flaky.length, "test", "tests")}
      />
      <Lede>
        Failed, then passed on a retry. A flaky test is a test problem until
        proved otherwise.
      </Lede>
      {report.flaky.map((test, index) => (
        <Finding
          key={`${test.file}:${test.line}:${test.title}`}
          testID={`triage-flaky-${index}`}
          number={test.runsFlaky}
          tone="warn"
          title={test.title}
          sub={`Flaky in ${count(test.runsFlaky, "run", "runs")} · last ${ago(test.lastAt)}`}
        >
          <Where text={`${test.file}:${test.line}`} />
          <Lede>What the failed attempt said:</Lede>
          <ErrorBox text={test.message} />
        </Finding>
      ))}
      {report.flaky.length ? null : (
        <Empty>No test was flaky in this period.</Empty>
      )}

      <Heading
        title="Same error, grouped"
        note={count(report.groups.length, "group", "groups")}
      />
      <Lede>Ten failures with one cause are one line here.</Lede>
      {report.groups.map((group, index) => (
        <Finding
          key={group.signature}
          testID={`triage-group-${index}`}
          number={group.count}
          tone="bad"
          title={group.categoryLabel}
          sub={`${count(group.tests, "test", "tests")} · for example ${group.example.title}`}
        >
          <ErrorBox text={group.sample || group.signature} />
        </Finding>
      ))}
      {report.groups.length ? null : (
        <Empty>Nothing to group in this period.</Empty>
      )}
    </View>
  );
}

// One line that opens in place: how many, what, and the detail under it.
function Finding({
  testID,
  number,
  tone,
  title,
  sub,
  children,
}: {
  testID: string;
  number: number;
  tone: Tone;
  title: string;
  sub: string;
  children: ReactNode;
}) {
  const colors = useColors();
  const [open, setOpen] = useState(false);
  return (
    <View style={[styles.finding, { borderBottomColor: colors.line }]}>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={({ pressed }) => [
          styles.line,
          pressed && { backgroundColor: colors.surface3 },
        ]}
      >
        <Text style={[styles.number, { color: toneColor(colors, tone) }]}>
          {number}
        </Text>
        <View style={styles.grow}>
          <Text style={[styles.title, { color: colors.ink }]}>{title}</Text>
          <Text style={[styles.sub, { color: colors.ink3 }]}>{sub}</Text>
        </View>
        <View style={open && styles.turned}>
          <Icon name="chevron" color={colors.ink3} />
        </View>
      </Pressable>
      {open ? (
        <View style={styles.detail} testID={`${testID}-detail`}>
          {children}
        </View>
      ) : null}
    </View>
  );
}

// Where the test is, and a sentence with a bold start.
function Where({ text }: { text: string }) {
  const colors = useColors();
  return <Text style={[styles.where, { color: colors.ink2 }]}>{text}</Text>;
}
function Words({ lead, text }: { lead: string; text: string }) {
  const colors = useColors();
  return (
    <Text style={[styles.words, { color: colors.ink2 }]}>
      <Text style={{ fontFamily: fonts.semibold, color: colors.ink }}>
        {lead}
      </Text>
      {text}
    </Text>
  );
}

// A known problem the failure looks like: a planted bug, or a kind of failure.
function Known({
  known,
}: {
  known: Report["mostFailing"][number]["similar"][number];
}) {
  const colors = useColors();
  return (
    <View style={[styles.known, { borderLeftColor: colors.lineStrong }]}>
      <View style={styles.knownTag}>
        <Tag text={known.kind === "fault" ? "Planted bug" : "Failure kind"} />
      </View>
      <Words lead={known.title} text="" />
      <Lede>{known.meaning}</Lede>
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  finding: { borderBottomWidth: 1 },
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 62,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  number: {
    width: 30,
    textAlign: "center",
    fontFamily: fonts.display,
    fontSize: 20,
  },
  title: { fontFamily: fonts.semibold, fontSize: 14.5 },
  sub: {
    fontFamily: fonts.regular,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 2,
  },
  turned: { transform: [{ rotate: "180deg" }] },
  detail: { gap: 10, paddingLeft: 46, paddingRight: 4, paddingBottom: 16 },
  where: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 18 },
  words: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20 },
  known: { borderLeftWidth: 2, paddingLeft: 12, gap: 4 },
  knownTag: { flexDirection: "row" },
});
