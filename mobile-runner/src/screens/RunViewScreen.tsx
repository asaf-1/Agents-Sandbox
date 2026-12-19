// One run: its three stages as they happen, stopping it or running it again,
// what the tests said, and the files it left. It changes by itself while the
// run is going (store.ts asks every 5 seconds).

import { useCallback, useState } from "react";
import { Linking, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useIsFocused } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import type { Results, Run, TestFailure } from "../api";
import { summaryOf } from "../catalog";
import {
  Button,
  ErrorText,
  Facts,
  Heading,
  Lede,
  Loading,
  OutcomePill,
  Page,
  Row,
  Rows,
  Screen,
} from "../components/ui";
import { Icon } from "../icons";
import { useLoad, useTick } from "../hooks";
import {
  ago,
  artifactWords,
  clock,
  count,
  flowIdOf,
  isActive,
  requesterOf,
  secondsOf,
  size,
  stageState,
  type Stage,
  type StageState,
} from "../runs";
import {
  ask,
  cancel,
  findRun,
  loadRun,
  nameOf,
  useRunner,
  watch,
  wentWrong,
} from "../store";
import { fonts, toneColor, useColors, type Tone } from "../theme";
import type { Root } from "../navigation";

export function RunViewScreen({
  route,
  navigation,
}: NativeStackScreenProps<Root, "RunView">) {
  const { id } = route.params;
  const run = useRunner((state) => findRun(state, id));
  const detail = useRunner((state) => state.details[id]);
  const results = useRunner((state) => state.results[id]);
  const problem = useRunner((state) => state.runProblem[id]);
  const flows = useRunner((state) => state.flows);
  const stub = useRunner((state) => !!state.dashboard?.dispatch.stub);
  const { refreshing, refresh } = useLoad(() => loadRun(id));
  const [stopping, setStopping] = useState(false);
  // While this screen is in view, this is the run to ask about.
  useFocusEffect(useCallback(() => watch(id, false), [id]));
  const going = !!run && isActive(run);
  useTick(useIsFocused() && going);

  const name = run ? nameOf(flows, run) : "Run";
  if (!run) {
    return (
      <Screen title={name} testID="panel-run-view" strip={false}>
        {problem ? (
          <Page lift>
            <ErrorText testID="run-view-error" text={problem} />
          </Page>
        ) : (
          <Loading />
        )}
      </Screen>
    );
  }
  const jobs = detail?.jobs ?? [];
  const files = detail?.artifacts ?? [];
  const flow = flows.find((one) => one.id === flowIdOf(run));
  const who = requesterOf(run);
  const took = clock(secondsOf(run));
  const stop = async () => {
    setStopping(true);
    await cancel(id).catch(wentWrong);
    setStopping(false);
  };
  return (
    <Screen
      title={name}
      testID="panel-run-view"
      strip={false}
      onRefresh={refresh}
      refreshing={refreshing}
    >
      <Page
        lift
        testID="run-view-page"
        refreshing={refreshing}
        onRefresh={refresh}
      >
        <View style={styles.top}>
          <View style={styles.grow}>
            <Lede testID="run-view-subtitle">
              {[
                `#${run.runNumber}`,
                who ? `started by ${who}` : "",
                ago(run.createdAt),
              ]
                .filter(Boolean)
                .join(" · ")}
            </Lede>
          </View>
          <OutcomePill run={run} />
        </View>
        <ErrorText testID="run-view-error" text={problem} />

        <View testID="run-view-steps">
          {(["plan", "tests", "report"] as const).map((stage, index) => (
            <StageLine
              key={stage}
              stage={stage}
              number={index + 1}
              state={stageState(stage, jobs, run)}
            />
          ))}
        </View>

        <View style={styles.buttons}>
          {going ? (
            <Button
              testID="run-view-cancel"
              title={stopping ? "Cancelling…" : "Cancel run"}
              kind="danger"
              icon="stop"
              disabled={stopping}
              onPress={() => void stop()}
              style={styles.grow}
            />
          ) : flow ? (
            <Button
              testID="run-view-rerun"
              title="Run again"
              kind="main"
              icon="refresh"
              onPress={() => ask(flow)}
              style={styles.grow}
            />
          ) : null}
          <Button
            testID="run-view-open"
            title="GitHub"
            icon="external"
            disabled={stub}
            onPress={() => void Linking.openURL(run.htmlUrl).catch(wentWrong)}
            style={styles.grow}
          />
        </View>
        {stub ? (
          <View style={styles.why}>
            <Lede>
              This runner only pretends to run, so there is no page on GitHub to
              open.
            </Lede>
          </View>
        ) : null}

        <Heading title="Result" />
        <ResultPart run={run} results={results} />

        <View style={styles.log}>
          <Rows>
            <Row
              testID="log-open"
              icon="terminal"
              title="Console output"
              sub={
                !jobs.length
                  ? "Appears when the first job starts"
                  : run.outcome === "failed"
                    ? `${count(jobs.length, "job", "jobs")}. The failing one opens first`
                    : `Everything printed by ${count(jobs.length, "job", "jobs")}`
              }
              end="right"
              onPress={() => navigation.navigate("Log", { id })}
            />
          </Rows>
        </View>

        <Heading title="This run" />
        <Facts
          testID="run-view-facts"
          items={[
            { name: "Checks", value: flow ? summaryOf(flow) : "" },
            { name: "Started by", value: who || "not recorded" },
            {
              name: "Started",
              value: new Date(run.createdAt).toLocaleString(),
            },
            {
              name: going ? "Running for" : "Took",
              value: took,
              testID: "run-view-took",
            },
            { name: "Branch", value: run.headBranch, mono: true },
            { name: "Flow id", value: flowIdOf(run), mono: true },
            { name: "Run id", value: String(run.id), mono: true },
          ]}
        />

        <Heading
          title="Files the run produced"
          note={files.length ? String(files.length) : ""}
        />
        {files.length ? (
          <Rows>
            {files.map((file) => (
              <Row
                key={file.id}
                testID="run-view-artifact"
                icon="file"
                title={file.name}
                sub={[
                  artifactWords(file.name),
                  file.expired ? "expired" : size(file.sizeInBytes),
                ]
                  .filter(Boolean)
                  .join(" · ")}
              />
            ))}
          </Rows>
        ) : (
          <Lede>
            {going
              ? "Nothing yet. Files appear as each stage finishes."
              : "This run left no files."}
          </Lede>
        )}
      </Page>
    </Screen>
  );
}

// --- Plan, Tests, Report -----------------------------------------------------

const STAGE_NAMES: Record<Stage, string> = {
  plan: "Plan",
  tests: "Tests",
  report: "Report",
};
const STAGE_TONES: Record<StageState["state"], Tone | null> = {
  waiting: null,
  running: "info",
  passed: "ok",
  failed: "bad",
  stopped: "warn",
  skipped: null,
};

// One stage: its number or mark in a circle, its words, and its time. A line
// joins it to the next one.
function StageLine({
  stage,
  number,
  state,
}: {
  stage: Stage;
  number: number;
  state: StageState;
}) {
  const colors = useColors();
  const tone = STAGE_TONES[state.state];
  const color = tone ? toneColor(colors, tone) : colors.ink3;
  const mark =
    state.state === "passed"
      ? "check"
      : state.state === "failed" || state.state === "stopped"
        ? "x"
        : null;
  const time =
    state.state === "running" && state.since
      ? clock((Date.now() - Date.parse(state.since)) / 1000)
      : state.took;
  return (
    <View style={styles.stage} testID={`stage-${stage}`}>
      <View style={styles.stageMark}>
        <View style={[styles.circle, { borderColor: color }]}>
          {mark ? (
            <Icon name={mark} size={16} weight={2.4} color={color} />
          ) : (
            <Text style={[styles.number, { color }]}>{number}</Text>
          )}
        </View>
        {stage === "report" ? null : (
          <View style={[styles.join, { backgroundColor: colors.lineStrong }]} />
        )}
      </View>
      <View style={styles.stageWords}>
        <Text style={[styles.stageName, { color: colors.ink }]}>
          {STAGE_NAMES[stage]}
        </Text>
        <Text
          style={[styles.stageText, { color: colors.ink2 }]}
          testID={`stage-${stage}-text`}
        >
          {state.text}
        </Text>
      </View>
      {time ? (
        <Text style={[styles.time, { color: colors.ink3 }]}>{time}</Text>
      ) : null}
    </View>
  );
}

// --- What the tests said --------------------------------------------------------

function ResultPart({ run, results }: { run: Run; results?: Results }) {
  const colors = useColors();
  if (isActive(run)) {
    return (
      <Lede testID="run-view-results">
        {run.outcome === "queued"
          ? "Waiting for a machine on GitHub. The tests start the moment one is free."
          : "The tests are running. What failed, if anything, is listed here the moment the run finishes."}
      </Lede>
    );
  }
  if (!results) return <Lede>Reading the results…</Lede>;
  if (!results.available) {
    return (
      <Lede testID="run-view-results">
        {run.outcomeNote || results.reason || "No results file for this run."}
      </Lede>
    );
  }
  // Passed and failed always; flaky and skipped when there are any.
  const counts: { name: string; value: string; tone: Tone | null }[] = [
    {
      name: "passed",
      value: String(results.passed),
      tone: results.passed ? "ok" : null,
    },
    {
      name: "failed",
      value: String(results.failed),
      tone: results.failed ? "bad" : null,
    },
  ];
  if (results.flaky)
    counts.push({ name: "flaky", value: String(results.flaky), tone: "warn" });
  if (results.skipped)
    counts.push({
      name: "skipped",
      value: String(results.skipped),
      tone: null,
    });
  if (results.durationMs !== null)
    counts.push({
      name: "test time",
      value: clock(results.durationMs / 1000),
      tone: null,
    });
  return (
    <View testID="run-view-results">
      <View style={styles.counts}>
        {counts.map((one) => (
          <View key={one.name}>
            <Text
              testID={`count-${one.name.replace(" ", "-")}`}
              style={[
                styles.countNumber,
                { color: one.tone ? toneColor(colors, one.tone) : colors.ink },
              ]}
            >
              {one.value}
            </Text>
            <Text style={[styles.countName, { color: colors.ink2 }]}>
              {one.name}
            </Text>
          </View>
        ))}
      </View>
      {run.outcomeNote ? <Lede>{run.outcomeNote}</Lede> : null}
      {results.failures.length ? (
        <>
          <Lede>What failed, in the words of the test:</Lede>
          {results.failures.map((one) => (
            <Failure
              key={`${one.file}:${one.line}:${one.title}`}
              failure={one}
              testID="run-view-failure"
            />
          ))}
          {results.failuresOmitted ? (
            <Lede>
              {`And ${count(results.failuresOmitted, "more failure", "more failures")} in the report on GitHub.`}
            </Lede>
          ) : null}
        </>
      ) : run.outcome === "passed" ? (
        <Lede>Every test passed.</Lede>
      ) : null}
      {results.flakyTests.length ? (
        <>
          <View style={styles.why}>
            <Lede>Passed on a retry, which is worth a look:</Lede>
          </View>
          {results.flakyTests.map((one) => (
            <Failure
              key={`${one.file}:${one.line}:${one.title}`}
              failure={one}
              testID="run-view-flaky"
            />
          ))}
        </>
      ) : null}
    </View>
  );
}

// One test that failed: its name, where it is, and its own error.
function Failure({
  failure,
  testID,
}: {
  failure: TestFailure;
  testID: string;
}) {
  const colors = useColors();
  return (
    <View
      testID={testID}
      style={[styles.failure, { borderTopColor: colors.line }]}
    >
      <Text style={[styles.failureTitle, { color: colors.ink }]}>
        {failure.title}
      </Text>
      <Text style={[styles.where, { color: colors.ink3 }]}>
        {`${failure.file}:${failure.line}`}
      </Text>
      <ErrorBox text={failure.message} />
    </View>
  );
}

// An error as the test printed it.
export function ErrorBox({ text }: { text: string }) {
  const colors = useColors();
  return text ? (
    <View
      style={[
        styles.box,
        { backgroundColor: colors.inset, borderColor: colors.line },
      ]}
    >
      <Text selectable style={[styles.boxText, { color: colors.ink }]}>
        {text.trim()}
      </Text>
    </View>
  ) : null;
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 18,
  },
  buttons: { flexDirection: "row", gap: 10, marginTop: 4 },
  why: { marginTop: 10 },
  log: { marginTop: 20 },
  stage: { flexDirection: "row", gap: 12, minHeight: 64 },
  stageMark: { alignItems: "center" },
  circle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  number: { fontFamily: fonts.bold, fontSize: 13 },
  join: { flex: 1, width: 2 },
  stageWords: { flex: 1, paddingBottom: 14 },
  stageName: { fontFamily: fonts.semibold, fontSize: 15 },
  stageText: { fontFamily: fonts.regular, fontSize: 13.5, marginTop: 1 },
  time: { fontFamily: fonts.monoMedium, fontSize: 13, marginTop: 4 },
  counts: {
    flexDirection: "row",
    flexWrap: "wrap",
    columnGap: 24,
    rowGap: 6,
    marginBottom: 10,
  },
  countNumber: { fontFamily: fonts.display, fontSize: 25 },
  countName: { fontFamily: fonts.regular, fontSize: 13 },
  failure: { borderTopWidth: 1, paddingVertical: 12, marginTop: 8 },
  failureTitle: { fontFamily: fonts.semibold, fontSize: 14.5 },
  where: {
    fontFamily: fonts.mono,
    fontSize: 12,
    lineHeight: 18,
    marginTop: 2,
  },
  box: { borderWidth: 1, borderRadius: 10, padding: 12, marginTop: 8 },
  boxText: { fontFamily: fonts.mono, fontSize: 12, lineHeight: 18 },
});
