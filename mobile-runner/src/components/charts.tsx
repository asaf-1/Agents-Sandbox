// The charts on Reports and Triage, drawn for a phone: bars with their
// numbers, one bar split by outcome, and two run-by-run charts where a press
// reads a run out in words. Colours only ever mean passed, failed, flaky and
// skipped, always with their names beside them.

import { useState, type ReactNode } from "react";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type LayoutChangeEvent,
} from "react-native";
import Svg, { Circle, Line as Rule, Polyline, Rect } from "react-native-svg";
import { fonts, toneColor, useColors, type Tone } from "../theme";
import { Empty } from "./ui";

// --- Bars ------------------------------------------------------------------------

// A name, a bar as long as its share of the biggest, and its number.
export function Bars({
  items,
  empty,
  testID,
}: {
  items: { name: string; value: number }[];
  empty: string;
  testID: string;
}) {
  const colors = useColors();
  if (!items.length) return <Empty>{empty}</Empty>;
  const most = Math.max(...items.map((item) => item.value));
  return (
    <View testID={testID}>
      {items.map((item) => (
        <View key={item.name} style={styles.bar}>
          <View style={styles.grow}>
            <Text style={[styles.barName, { color: colors.ink }]}>
              {item.name}
            </Text>
            <View
              style={[
                styles.barFill,
                {
                  backgroundColor: colors.ink2,
                  width: `${Math.max(2, (item.value / most) * 100)}%`,
                },
              ]}
            />
          </View>
          <Text style={[styles.barValue, { color: colors.ink }]}>
            {item.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

// --- One bar, split by outcome ------------------------------------------------------

export type Part = { name: string; value: number; tone: Tone };
export function SplitBar({ parts }: { parts: Part[] }) {
  const colors = useColors();
  return (
    <View>
      <View style={styles.split}>
        {parts
          .filter((part) => part.value)
          .map((part) => (
            <View
              key={part.name}
              style={{
                flexGrow: part.value,
                flexBasis: 0,
                minWidth: 5,
                borderRadius: 3,
                backgroundColor: toneColor(colors, part.tone),
              }}
            />
          ))}
      </View>
      <View style={styles.legend}>
        {parts.map((part) => (
          <View key={part.name} style={styles.legendWide}>
            <Dot tone={part.tone} />
            <Text
              style={[styles.legendName, styles.grow, { color: colors.ink2 }]}
            >
              {part.name}
            </Text>
            <Text style={[styles.legendValue, { color: colors.ink }]}>
              {part.value.toLocaleString("en-US")}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

// A colour's dot, beside its name.
function Dot({ tone }: { tone: Tone }) {
  const colors = useColors();
  return (
    <View style={[styles.dot, { backgroundColor: toneColor(colors, tone) }]} />
  );
}

// --- Run by run ------------------------------------------------------------------------

// The chart's height, and the room for its numbers on the left.
const HEIGHT = 130;
const LEFT = 42;
const TOP = 8;
const BOTTOM = 6;

// The next round number up, so the top line reads well.
function roundUp(value: number): number {
  const step = 10 ** Math.floor(Math.log10(value || 1));
  return Math.ceil(value / step / 0.5) * 0.5 * step;
}

// The frame both charts share: three lines with their numbers, the drawing, a
// press on each run, and the sentence that reads it out.
function Frame({
  testID,
  most,
  unit,
  words,
  children,
}: {
  testID: string;
  most: number;
  unit: string;
  words: string[];
  children: (place: {
    width: number;
    y: (value: number) => number;
  }) => ReactNode;
}) {
  const colors = useColors();
  const [width, setWidth] = useState(0);
  const [chosen, setChosen] = useState(-1);
  const y = (value: number) =>
    TOP + (1 - value / most) * (HEIGHT - TOP - BOTTOM);
  const marks = [most, most / 2, 0];
  return (
    <View testID={testID}>
      <View style={styles.chart}>
        <View style={styles.marks}>
          {marks.map((mark) => (
            <Text
              key={mark}
              style={[styles.mark, { color: colors.ink3, top: y(mark) - 8 }]}
            >
              {`${(Math.round(mark * 10) / 10).toLocaleString("en-US")}${unit}`}
            </Text>
          ))}
        </View>
        <View
          style={styles.grow}
          onLayout={(event: LayoutChangeEvent) =>
            setWidth(event.nativeEvent.layout.width)
          }
        >
          {width ? (
            <Svg width={width} height={HEIGHT}>
              {marks.map((mark) => (
                <Rule
                  key={mark}
                  x1={0}
                  x2={width}
                  y1={y(mark)}
                  y2={y(mark)}
                  stroke={colors.line}
                />
              ))}
              {children({ width, y })}
            </Svg>
          ) : null}
          <View style={[StyleSheet.absoluteFill, styles.presses]}>
            {words.map((text, index) => (
              <Pressable
                key={index}
                testID={`${testID}-${index}`}
                accessibilityRole="button"
                accessibilityLabel={text}
                onPress={() => setChosen(index)}
                style={[
                  styles.grow,
                  index === chosen && { backgroundColor: colors.accentSoft },
                ]}
              />
            ))}
          </View>
        </View>
      </View>
      <Text
        testID={`${testID}-readout`}
        accessibilityLiveRegion="polite"
        style={[styles.readout, { color: colors.ink2 }]}
      >
        {words[chosen] ?? "Tap the chart to read a run."}
      </Text>
    </View>
  );
}

// One number per run, joined by a line.
export function LineChart({
  testID,
  points,
  tone,
  unit,
  most,
  empty,
}: {
  testID: string;
  points: { value: number; words: string }[];
  tone: Tone;
  unit: string;
  most?: number;
  empty: string;
}) {
  const colors = useColors();
  if (!points.length) return <Empty>{empty}</Empty>;
  const color = toneColor(colors, tone);
  const top = most ?? roundUp(Math.max(...points.map((point) => point.value)));
  return (
    <Frame
      testID={testID}
      most={top}
      unit={unit}
      words={points.map((point) => point.words)}
    >
      {({ width, y }) => {
        const step = width / points.length;
        const places = points.map((point, index) => ({
          x: step * (index + 0.5),
          y: y(point.value),
        }));
        return (
          <>
            <Polyline
              points={places.map((place) => `${place.x},${place.y}`).join(" ")}
              fill="none"
              stroke={color}
              strokeWidth={2}
              strokeLinejoin="round"
            />
            {places.map((place) => (
              <Circle
                key={place.x}
                cx={place.x}
                cy={place.y}
                r={4}
                fill={color}
                stroke={colors.bg}
                strokeWidth={2}
              />
            ))}
          </>
        );
      }}
    </Frame>
  );
}

// Each run's tests as one bar, split by outcome from the bottom up. A part too
// small to see is still drawn two points high.
export function StackChart({
  testID,
  runs,
  empty,
}: {
  testID: string;
  runs: { parts: Part[]; words: string }[];
  empty: string;
}) {
  const colors = useColors();
  if (!runs.length) return <Empty>{empty}</Empty>;
  const total = (parts: Part[]) =>
    parts.reduce((sum, part) => sum + part.value, 0);
  const top = roundUp(Math.max(...runs.map((run) => total(run.parts))));
  return (
    <View>
      <Frame
        testID={testID}
        most={top}
        unit=""
        words={runs.map((run) => run.words)}
      >
        {({ width, y }) => {
          const step = width / runs.length;
          const wide = Math.max(4, Math.min(24, step - 3));
          return runs.map((run, index) => {
            let from = y(0);
            return run.parts
              .filter((part) => part.value)
              .map((part) => {
                const high = Math.max(2, y(0) - y(part.value));
                from -= high;
                const at = from;
                from -= 1;
                return (
                  <Rect
                    key={`${index}-${part.name}`}
                    x={step * (index + 0.5) - wide / 2}
                    y={at}
                    width={wide}
                    height={high}
                    rx={1}
                    fill={toneColor(colors, part.tone)}
                  />
                );
              });
          });
        }}
      </Frame>
      <View style={styles.legend}>
        {runs[0].parts.map((part) => (
          <View key={part.name} style={styles.legendShort}>
            <Dot tone={part.tone} />
            <Text style={[styles.legendName, { color: colors.ink2 }]}>
              {part.name}
            </Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1 },
  bar: {
    flexDirection: "row",
    alignItems: "flex-end",
    gap: 12,
    paddingVertical: 7,
  },
  barName: { fontFamily: fonts.regular, fontSize: 14, marginBottom: 5 },
  barFill: {
    height: 8,
    borderTopRightRadius: 4,
    borderBottomRightRadius: 4,
  },
  barValue: {
    minWidth: 28,
    textAlign: "right",
    fontFamily: fonts.semibold,
    fontSize: 14,
    marginBottom: -4,
  },
  split: { flexDirection: "row", gap: 2, height: 14, marginBottom: 12 },
  legend: {
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: 8,
    columnGap: 20,
  },
  legendWide: {
    flexGrow: 1,
    flexBasis: "42%",
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  legendShort: { flexDirection: "row", alignItems: "center", gap: 7 },
  legendName: { fontFamily: fonts.regular, fontSize: 14 },
  legendValue: { fontFamily: fonts.semibold, fontSize: 14 },
  dot: { width: 9, height: 9, borderRadius: 5 },
  chart: { flexDirection: "row", height: HEIGHT, marginTop: 10 },
  marks: { width: LEFT },
  mark: {
    position: "absolute",
    right: 8,
    fontFamily: fonts.medium,
    fontSize: 11,
  },
  presses: { flexDirection: "row" },
  readout: {
    fontFamily: fonts.regular,
    fontSize: 13,
    minHeight: 20,
    marginTop: 8,
    marginBottom: 8,
  },
});
