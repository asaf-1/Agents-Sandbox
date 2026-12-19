// Run: everything that can be run, by suite, page or single check. Each
// category is one bold line that opens in place, one at a time, and stays at
// the top while its list scrolls (Asaf, 2026-12-19: "each category 1 line u
// click it expend"). A search or a choice in the dropdown shows what matches,
// already open.

import {
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ComponentRef,
} from "react";
import { FlatList, Pressable, StyleSheet, Text, View } from "react-native";
import type { Flow } from "../api";
import {
  categoriesOf,
  categoryOf,
  fits,
  LEVELS,
  matches,
  pickOptions,
  type Level,
} from "../catalog";
import {
  Button,
  Empty,
  Loading,
  Row,
  Screen,
  SearchBox,
  Segments,
  useNav,
  usePull,
} from "../components/ui";
import { Select } from "../components/sheets";
import { FlowRow } from "../components/rows";
import { Icon, type IconName } from "../icons";
import { useLoad } from "../hooks";
import { capital, count } from "../runs";
import { loadFlows, useRunner } from "../store";
import { fonts, MAX_WIDTH, useColors } from "../theme";

// A line of the list: a category, something to run under it, or the one line
// shown when there is nothing.
type Line =
  | {
      kind: "category";
      key: string;
      label: string;
      icon: IconName;
      size: number;
      open: boolean;
    }
  | { kind: "flow"; key: string; flow: Flow }
  | { kind: "nothing"; key: string };

// A view on the screen, which can say where it is.
type Place = ComponentRef<typeof View>;

// The run options in one line ("Chromium · Pipeline build · auto shards").
function useOptionsSummary(): string {
  const options = useRunner((state) => state.options);
  const environments = useRunner((state) => state.environments);
  const environment = environments.find(
    (one) => one.name === options.environment,
  );
  return [
    capital(options.browser),
    options.targetUrl || environment?.label || "pipeline",
    options.shards ? `${options.shards} shards` : "auto shards",
    Number(options.retries)
      ? count(Number(options.retries), "retry", "retries")
      : "",
  ]
    .filter(Boolean)
    .join(" · ");
}

export function RunScreen() {
  const colors = useColors();
  const nav = useNav();
  const flows = useRunner((state) => state.flows);
  const summary = useOptionsSummary();
  const { refreshing, refresh } = useLoad(loadFlows);
  // How far the list is scrolled, kept for holding a pressed line in place.
  const scrolled = useRef(0);
  const pull = usePull(refreshing, refresh, (y) => {
    scrolled.current = y;
  });

  // What is chosen: the level, the dropdown, the search, and the open category.
  const [level, setLevel] = useState<Level>("group");
  const [pick, setPick] = useState("");
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState("");
  const { one, many } = LEVELS.find((each) => each.kind === level)!;
  const finding = !!pick || !!typed.trim();
  const clear = () => {
    setPick("");
    setTyped("");
  };

  // This level's flows, what the search leaves, and what the dropdown leaves.
  const here = useMemo(
    () => flows.filter((flow) => flow.kind === level),
    [flows, level],
  );
  const typedHere = useMemo(
    () => here.filter((flow) => matches(flow, typed)),
    [here, typed],
  );
  const found = useMemo(
    () => typedHere.filter((flow) => fits(flow, pick)),
    [typedHere, pick],
  );

  // The lines: every category that has something, and what is under the open
  // ones. While finding, all are open.
  const lines = useMemo(
    () =>
      categoriesOf(level).flatMap<Line>((category) => {
        const under = found.filter((flow) => categoryOf(flow) === category.key);
        if (!under.length) return [];
        const isOpen = finding || open === category.key;
        return [
          {
            kind: "category",
            key: category.key,
            label: category.label,
            icon: category.icon,
            size: under.length,
            open: isOpen,
          },
          ...(isOpen
            ? under.map<Line>((flow) => ({ kind: "flow", key: flow.id, flow }))
            : []),
        ];
      }),
    [found, level, finding, open],
  );
  const shown: Line[] = lines.length
    ? lines
    : [{ kind: "nothing", key: "nothing" }];
  // A category stays at the top while its list scrolls. There is always at
  // least one such line (the "nothing" one when the list is empty): going from
  // none to some makes the phone build the whole list again, and the search box
  // would lose its keyboard while somebody types. The list counts its own
  // header as line 0.
  const stuck = shown.flatMap((line, index) =>
    line.kind === "flow" ? [] : [index + 1],
  );

  // Opening one category closes the one above it, which would move the pressed
  // line away. Where it was is noted, and the list is moved so it stays under
  // the finger.
  const list = useRef<FlatList<Line>>(null);
  const frame = useRef<Place>(null);
  const bands = useRef<Record<string, Place | null>>({});
  const held = useRef<{ key: string; y: number } | null>(null);
  const topOf = (view: Place | null | undefined) => {
    let y: number | null = null;
    view?.measureInWindow((_x: number, top: number) => {
      y = top;
    });
    return y as number | null;
  };
  const press = (key: string) => {
    const y = topOf(bands.current[key]);
    const top = topOf(frame.current) ?? 0;
    if (y !== null) held.current = { key, y: Math.max(y, top) };
    setOpen(open === key ? "" : key);
  };
  useLayoutEffect(() => {
    const was = held.current;
    held.current = null;
    if (!was) return;
    const y = topOf(bands.current[was.key]);
    if (y === null || Math.abs(y - was.y) < 1) return;
    list.current?.scrollToOffset({
      offset: Math.max(0, scrolled.current + y - was.y),
      animated: false,
    });
  }, [open]);

  return (
    <Screen
      title="Run"
      testID="panel-run"
      logo
      onRefresh={refresh}
      refreshing={refreshing}
    >
      <View ref={frame} style={styles.fill} collapsable={false}>
        <FlatList
          ref={list}
          testID="flow-list"
          data={shown}
          // Android's list removes lines that are out of sight, which breaks with
          // lines that stay at the top: they vanished, and the app crashed when a
          // search was cleared ("addViewAt: failed to insert view", 2026-12-19).
          removeClippedSubviews={false}
          keyExtractor={(line) => `${line.kind}-${line.key}`}
          stickyHeaderIndices={stuck}
          {...pull}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          initialNumToRender={14}
          contentContainerStyle={styles.content}
          ListHeaderComponent={
            <View style={styles.column}>
              <Segments<Level>
                testID="level"
                value={level}
                onChange={(next) => {
                  setLevel(next);
                  setPick("");
                  setOpen("");
                }}
                options={LEVELS.map((each) => ({
                  value: each.kind,
                  label: each.label,
                  note: String(
                    flows.filter((flow) => flow.kind === each.kind).length,
                  ),
                }))}
              />
              <Select
                testID="flow-pick"
                title={level === "group" ? "Type" : "Type or part of the bank"}
                groups={pickOptions(level, typedHere)}
                value={pick}
                onChange={setPick}
                style={styles.gap}
              />
              <SearchBox
                testID="flow-filter"
                value={typed}
                onChange={setTyped}
                placeholder="Search by name, page or id…"
                style={styles.gap}
              />
              <Row
                testID="options-open"
                icon="sliders"
                title="Run options"
                sub={summary}
                end="right"
                onPress={() => nav.navigate("Options")}
              />
              {finding && found.length ? (
                <View style={styles.found}>
                  <Text
                    testID="flow-count"
                    style={{ color: colors.ink2, fontSize: 14 }}
                  >
                    {`${found.length} of ${count(here.length, one, many)}`}
                  </Text>
                  <Pressable
                    testID="flow-filters-clear"
                    accessibilityRole="button"
                    hitSlop={12}
                    onPress={clear}
                    style={({ pressed }) => pressed && { opacity: 0.5 }}
                  >
                    <Text style={[styles.clear, { color: colors.ink }]}>
                      Clear
                    </Text>
                  </Pressable>
                </View>
              ) : null}
            </View>
          }
          renderItem={({ item }) =>
            item.kind === "nothing" ? (
              <View style={styles.column}>
                {!flows.length ? (
                  <Loading />
                ) : (
                  <>
                    <Empty testID="flow-list-empty">
                      {`No ${many} match${typed.trim() ? ` “${typed.trim()}”` : ""}${pick ? `${typed.trim() ? " with" : ""} the choice above` : ""}.`}
                    </Empty>
                    <Button
                      testID="flow-filters-reset"
                      title="Clear the search"
                      onPress={clear}
                    />
                  </>
                )}
              </View>
            ) : item.kind === "flow" ? (
              <View style={styles.column}>
                <FlowRow flow={item.flow} />
              </View>
            ) : (
              <View
                ref={(view) => {
                  bands.current[item.key] = view;
                }}
                collapsable={false}
                style={[styles.bandPlace, { backgroundColor: colors.bg }]}
              >
                <Pressable
                  testID={`category-${item.key}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.label}, ${count(item.size, one, many)}`}
                  accessibilityState={{ expanded: item.open }}
                  disabled={finding}
                  onPress={() => press(item.key)}
                  style={({ pressed }) => [
                    styles.band,
                    {
                      backgroundColor:
                        item.open || pressed
                          ? colors.surface3
                          : colors.surface2,
                      borderLeftColor:
                        item.open || pressed
                          ? colors.accent
                          : colors.lineStrong,
                    },
                  ]}
                >
                  <Icon name={item.icon} size={22} color={colors.ink} />
                  <Text style={[styles.bandName, { color: colors.ink }]}>
                    {item.label}
                  </Text>
                  <Text style={[styles.bandSize, { color: colors.ink2 }]}>
                    {count(item.size, one, many)}
                  </Text>
                  {finding ? null : (
                    <View style={item.open && styles.turned}>
                      <Icon name="chevron" color={colors.ink2} />
                    </View>
                  )}
                </Pressable>
              </View>
            )
          }
        />
      </View>
    </Screen>
  );
}

const column = {
  width: "100%",
  maxWidth: MAX_WIDTH,
  alignSelf: "center",
  paddingHorizontal: 16,
} as const;
const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { paddingTop: 4, paddingBottom: 28 },
  column,
  gap: { marginTop: 8 },
  found: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingTop: 14,
    paddingBottom: 4,
    paddingHorizontal: 4,
  },
  clear: {
    fontFamily: fonts.semibold,
    fontSize: 14,
    textDecorationLine: "underline",
  },
  bandPlace: { paddingTop: 8 },
  band: {
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingLeft: 14,
    paddingRight: 16,
    borderLeftWidth: 4,
  },
  bandName: { flex: 1, fontFamily: fonts.display, fontSize: 19 },
  bandSize: { fontFamily: fonts.semibold, fontSize: 13.5 },
  turned: { transform: [{ rotate: "180deg" }] },
});
