// A run's console output: one job at a time, the failing one first, with a
// search through it and a jump to its end.

import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ScrollViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";
import type { NativeStackScreenProps } from "@react-navigation/native-stack";
import {
  Button,
  Lede,
  Loading,
  RoundButton,
  Screen,
  SearchBox,
  usePull,
} from "../components/ui";
import { Select } from "../components/sheets";
import { useLoad } from "../hooks";
import { firstJob, jobTone } from "../runs";
import { loadLogs, useRunner, watch } from "../store";
import { fonts, MAX_WIDTH, useColors, type Colors } from "../theme";
import type { Root } from "../navigation";

// The output is drawn in blocks of ten lines, so the list knows how high each
// part is and a search can jump to the right place.
const BLOCK = 10;

// A line's colour: a failure, a pass, the pipeline's own lines, or plain.
function lineColor(line: string, colors: Colors): string {
  if (/✘|^\s+Error:|FAILED/.test(line)) return colors.badText;
  if (/✓|PASSED/.test(line)) return colors.okText;
  if (/^##\[|^\[(plan|flow|report)\]|^=+/.test(line)) return colors.ink3;
  return colors.ink;
}

// Where a word is found: the line, and how many came before it.
type Match = { line: number };
function findAll(lines: string[], word: string): Match[] {
  const wanted = word.trim().toLowerCase();
  if (!wanted) return [];
  return lines.flatMap((text, line) => {
    const found: Match[] = [];
    const low = text.toLowerCase();
    for (
      let at = low.indexOf(wanted);
      at !== -1;
      at = low.indexOf(wanted, at + wanted.length)
    )
      found.push({ line });
    return found;
  });
}

export function LogScreen({ route }: NativeStackScreenProps<Root, "Log">) {
  const { id } = route.params;
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const jobs = useRunner((state) => state.logs[id]);
  const { refreshing, refresh } = useLoad(() => loadLogs(id));
  const pull = usePull(refreshing, refresh);
  // While this screen is in view, the run's output is asked for again too.
  useFocusEffect(useCallback(() => watch(id, true), [id]));

  // The job shown: the one picked, or the first one worth reading.
  const [picked, setPicked] = useState("");
  const job =
    jobs?.find((one) => String(one.id) === picked) ?? firstJob(jobs ?? []);
  const lines = useMemo(
    () => (job?.text ?? "").replace(/\n+$/, "").split("\n"),
    [job?.text],
  );
  const blocks = useMemo(
    () =>
      Array.from({ length: Math.ceil(lines.length / BLOCK) }, (_, index) =>
        lines.slice(index * BLOCK, (index + 1) * BLOCK),
      ),
    [lines],
  );

  // The search: every place the word is, and the one shown now.
  const [word, setWord] = useState("");
  const [at, setAt] = useState(0);
  const found = useMemo(() => findAll(lines, word), [lines, word]);
  const now = found.length ? at % found.length : 0;

  // Jump to the match shown now: its block's place, then its line inside it.
  const page = useRef<ScrollViewInstance>(null);
  const places = useRef<Record<number, { y: number; height: number }>>({});
  const line = found[now]?.line;
  useEffect(() => {
    if (line === undefined) return;
    const block = places.current[Math.floor(line / BLOCK)];
    if (!block) return;
    page.current?.scrollTo({
      y: Math.max(0, block.y + (block.height * (line % BLOCK)) / BLOCK - 90),
      animated: true,
    });
  }, [line, now, word]);

  return (
    <Screen
      title="Console output"
      testID="panel-log"
      strip={false}
      onRefresh={refresh}
      refreshing={refreshing}
    >
      {!jobs ? (
        <Loading />
      ) : (
        <>
          <View style={styles.tools}>
            {job ? (
              <Select
                testID="log-job"
                title="Job"
                marked={false}
                groups={[
                  {
                    options: jobs.map((one) => ({
                      value: String(one.id),
                      label: one.name,
                      note:
                        one.status === "completed"
                          ? (one.conclusion ?? "")
                          : "running",
                      tone: jobTone(one),
                    })),
                  },
                ]}
                value={String(job.id)}
                onChange={(next) => {
                  setPicked(next);
                  setAt(0);
                  places.current = {};
                  page.current?.scrollTo({ y: 0, animated: false });
                }}
              />
            ) : null}
            <View style={styles.find}>
              <SearchBox
                testID="log-find"
                value={word}
                onChange={(next) => {
                  setWord(next);
                  setAt(0);
                }}
                placeholder="Find in the output…"
                style={styles.grow}
              />
              {word.trim() ? (
                <>
                  <Text
                    testID="log-found"
                    style={[styles.foundText, { color: colors.ink2 }]}
                  >
                    {found.length ? `${now + 1}/${found.length}` : "0"}
                  </Text>
                  <RoundButton
                    testID="log-next"
                    label="Next match"
                    icon="down"
                    onPress={() => setAt(now + 1)}
                  />
                </>
              ) : null}
            </View>
          </View>
          <View
            style={[
              styles.paper,
              { backgroundColor: colors.inset, borderTopColor: colors.line },
            ]}
          >
            <ScrollView
              ref={page}
              testID="log-text"
              {...pull}
              contentContainerStyle={{
                padding: 14,
                paddingBottom: 84 + insets.bottom,
              }}
            >
              {!job ? (
                <Lede>
                  No job has started yet. The output appears here by itself.
                </Lede>
              ) : !job.text ? (
                <Lede>{job.note || "No output yet for this job."}</Lede>
              ) : (
                <>
                  {job.note ? <Lede>{job.note}</Lede> : null}
                  {blocks.map((block, index) => {
                    const first = index * BLOCK;
                    const here =
                      line !== undefined &&
                      line >= first &&
                      line < first + BLOCK;
                    // Which match inside this block is the one shown now.
                    const before = here
                      ? found.filter((one) => one.line < first).length
                      : 0;
                    return (
                      <View
                        key={first}
                        onLayout={({ nativeEvent: { layout } }) => {
                          places.current[index] = layout;
                        }}
                      >
                        <Block
                          lines={block}
                          word={word.trim().toLowerCase()}
                          current={here ? now - before : -1}
                          last={index === blocks.length - 1}
                          colors={colors}
                        />
                      </View>
                    );
                  })}
                </>
              )}
            </ScrollView>
            <Button
              testID="log-end"
              title="End"
              icon="down"
              onPress={() => page.current?.scrollToEnd({ animated: true })}
              style={[styles.end, { bottom: 14 + insets.bottom }]}
            />
          </View>
        </>
      )}
    </Screen>
  );
}

// Ten lines, each in its colour, with the searched word marked. Drawn again
// only when something in it changes.
const Block = memo(function Block({
  lines,
  word,
  current,
  last,
  colors,
}: {
  lines: string[];
  word: string;
  current: number;
  last: boolean;
  colors: Colors;
}) {
  let seen = 0;
  // A line cut where the word is, the word itself marked.
  const marked = (text: string) => {
    if (!word || !text.toLowerCase().includes(word)) return text;
    const parts = [];
    let from = 0;
    for (
      let at = text.toLowerCase().indexOf(word);
      at !== -1;
      at = text.toLowerCase().indexOf(word, from)
    ) {
      const isNow = seen === current;
      parts.push(
        text.slice(from, at),
        <Text
          key={at}
          style={{
            backgroundColor: isNow ? colors.warn : colors.warnLine,
            color: isNow ? "#0a0a0a" : colors.ink,
          }}
        >
          {text.slice(at, at + word.length)}
        </Text>,
      );
      seen += 1;
      from = at + word.length;
    }
    parts.push(text.slice(from));
    return parts;
  };
  return (
    <>
      {lines.map((text, index) => (
        <Text
          key={index}
          testID={
            last && index === lines.length - 1 ? "log-last-line" : undefined
          }
          style={[styles.line, { color: lineColor(text, colors) }]}
        >
          {marked(text || " ")}
        </Text>
      ))}
    </>
  );
});

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  tools: {
    width: "100%",
    maxWidth: MAX_WIDTH,
    alignSelf: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 10,
  },
  find: { flexDirection: "row", alignItems: "center", gap: 4 },
  foundText: {
    minWidth: 48,
    textAlign: "center",
    fontFamily: fonts.medium,
    fontSize: 13,
  },
  paper: { flex: 1, borderTopWidth: 1 },
  line: { fontFamily: fonts.mono, fontSize: 11.5, lineHeight: 18 },
  end: {
    position: "absolute",
    right: 16,
    minHeight: 46,
    borderRadius: 23,
    elevation: 5,
  },
});
