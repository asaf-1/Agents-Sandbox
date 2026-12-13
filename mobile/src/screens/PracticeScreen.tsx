// Practice: the bank's planted bugs as a checklist. A dot per bug at the top
// (red when on), "x of y on", All / On now, Turn all off, then one thin line per
// bug: tap its circle to turn it on or off, tap the line for its hint. The bugs
// are on for this phone only (the bank keeps them per visitor, through the
// practice cookie), the same switch as the website's practice page.

// React's state, the phone's parts, and the icons.
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Bug, PowerOff } from "lucide-react-native";
// The bank's practice calls, the loader, the shared parts, the look.
import { BankError, getPractice, pickPractice } from "../api";
import { useLoad } from "../useLoad";
import {
  Button,
  ErrorText,
  Header,
  Loading,
  Note,
  Screen,
  Segments,
  text,
} from "../components/ui";
import { colors, fonts } from "../theme";

export function PracticeScreen() {
  const { data, setData, error, refreshing, pull } = useLoad(getPractice);
  // Which list is shown, which line is open, and the bank's refusal.
  const [filter, setFilter] = useState<"all" | "on">("all");
  const [open, setOpen] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);

  // Ask the bank for exactly these bugs; show what it says is on.
  async function pick(flags: string[]) {
    if (!data) return;
    setProblem(null);
    try {
      const { armed } = await pickPractice(flags);
      setData({ ...data, armed });
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    }
  }

  const armed = new Set(data?.armed ?? []);
  const list = (data?.bugs ?? []).filter(
    (b) => filter === "all" || armed.has(b.flag),
  );

  return (
    <Screen
      testID="practice-page"
      header={<Header title="Practice" />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <Note
        lead="Planted bugs, for you only."
        lines={[
          "Turn one on, then find it in the app.",
          "Nobody else sees them.",
        ]}
      />
      <ErrorText testID="practice-error" message={error ?? problem} />
      {!data ? (
        <Loading testID="practice-loading" />
      ) : (
        <>
          {/* A dot per bug, and how many are on. */}
          <View
            style={styles.dots}
            accessible
            accessibilityLabel={`${armed.size} of ${data.total} on`}
          >
            {data.bugs.map((b) => (
              <View
                key={b.flag}
                style={[styles.dot, armed.has(b.flag) && styles.dotOn]}
              />
            ))}
          </View>
          <Text style={text.small} testID="practice-count">
            {armed.size} of {data.total} on
          </Text>

          {/* Which list: the chosen one is lit. */}
          <Segments
            testID="practice-filter"
            value={filter}
            onChange={setFilter}
            options={[
              { value: "all", label: "All" },
              { value: "on", label: "On now" },
            ]}
          />
          {/* Switching every bug off is an action, not a list: its own
              button, greyed out when none is on. */}
          <Button
            testID="practice-all-off"
            title={
              armed.size === 0
                ? "Turn all off"
                : `Turn all off (${armed.size} on)`
            }
            kind="danger"
            icon={PowerOff}
            disabled={armed.size === 0}
            onPress={() => void pick([])}
          />

          {/* One line per bug. */}
          {list.length === 0 ? (
            <Text style={[text.lead, styles.none]} testID="practice-none-on">
              No bug is on. Tap a circle to turn one on.
            </Text>
          ) : (
            list.map((b) => {
              const on = armed.has(b.flag);
              return (
                <View key={b.flag}>
                  <Pressable
                    testID={`practice-bug-${b.flag}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${b.title}. ${b.kind}. Show the hint`}
                    onPress={() => setOpen(open === b.flag ? null : b.flag)}
                    style={styles.row}
                  >
                    <Pressable
                      testID={`practice-toggle-${b.flag}`}
                      accessibilityRole="checkbox"
                      accessibilityLabel={`Turn on: ${b.title}`}
                      accessibilityState={{ checked: on }}
                      hitSlop={10}
                      onPress={() =>
                        void pick(
                          on
                            ? [...armed].filter((f) => f !== b.flag)
                            : [...armed, b.flag],
                        )
                      }
                      style={[styles.tick, on && styles.tickOn]}
                    >
                      {on ? <Bug color="#fff" size={14} /> : null}
                    </Pressable>
                    <Text style={styles.title}>{b.title}</Text>
                    <Text style={styles.kind}>{b.kind}</Text>
                  </Pressable>
                  {open === b.flag ? (
                    <Text
                      style={styles.hint}
                      testID={`practice-hint-${b.flag}`}
                    >
                      {b.hint}
                    </Text>
                  ) : null}
                </View>
              );
            })
          )}
        </>
      )}
    </Screen>
  );
}

// The dots and each bug's line.
const styles = StyleSheet.create({
  dots: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 14,
    marginBottom: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.lineSolid,
  },
  dotOn: { backgroundColor: colors.down },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tick: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.text3,
    alignItems: "center",
    justifyContent: "center",
  },
  tickOn: { borderColor: colors.down, backgroundColor: colors.down },
  title: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 15,
  },
  kind: {
    color: colors.text3,
    fontFamily: fonts.regular,
    fontSize: 11,
    borderWidth: 1,
    borderColor: colors.lineSolid,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 1,
    maxWidth: 120,
  },
  hint: {
    color: colors.text2,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    paddingLeft: 38,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  none: { marginTop: 18 },
});
