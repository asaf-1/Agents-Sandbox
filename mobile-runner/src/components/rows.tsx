// The two lines shown on more than one screen: something to run, and a run.

import { memo } from "react";
import { Text } from "react-native";
import type { Flow, Run } from "../api";
import { estimate, iconOf, labelOf, pageOf, testsOf } from "../catalog";
import {
  ago,
  clock,
  flowIdOf,
  isActive,
  OUTCOMES,
  requesterOf,
  roughly,
  secondsOf,
} from "../runs";
import { ask, nameOf, useRunner } from "../store";
import { toneColor, useColors } from "../theme";
import { Row, useNav } from "./ui";

// Something to run: how many tests, about how long, and how it went last time.
// Pressing it opens the "Run this?" sheet.
export const FlowRow = memo(function FlowRow({ flow }: { flow: Flow }) {
  const colors = useColors();
  const flows = useRunner((state) => state.flows);
  const runs = useRunner((state) => state.runs) ?? [];
  const last = runs.find((run) => flowIdOf(run) === flow.id);
  const page = pageOf(flow, flows);
  const { icon, tone } = iconOf(flow);
  const words = [
    page ? `In ${labelOf(page)}` : "",
    testsOf(flow),
    roughly(estimate(flow, runs).seconds),
  ]
    .filter(Boolean)
    .join(" · ");
  // The last run, in its outcome's colour.
  const outcome = last ? OUTCOMES[last.outcome] : undefined;
  const how =
    last && outcome
      ? isActive(last)
        ? `${outcome.label} now`
        : `${outcome.label.toLowerCase()} ${ago(last.createdAt)}`
      : "";
  return (
    <Row
      testID={`flow-${flow.id}`}
      label={`Run ${labelOf(flow)}. ${words}${how ? `. ${how}` : ""}`}
      icon={icon}
      tone={tone}
      title={labelOf(flow)}
      sub={
        <>
          {words}
          {outcome ? (
            <>
              {" · "}
              <Text style={{ color: toneColor(colors, outcome.tone) }}>
                {how}
              </Text>
            </>
          ) : null}
        </>
      }
      end="play"
      onPress={() => ask(flow)}
    />
  );
});

// A run: how it ended, its number, who started it, when, and how long it took.
// Pressing it opens its screen.
export function RunRow({ run }: { run: Run }) {
  const colors = useColors();
  const nav = useNav();
  const flows = useRunner((state) => state.flows);
  const { label, icon, tone } = OUTCOMES[run.outcome];
  return (
    <Row
      testID={`run-${run.runNumber}`}
      icon={icon}
      tone={tone}
      title={nameOf(flows, run)}
      sub={[label, `#${run.runNumber}`, requesterOf(run), ago(run.createdAt)]
        .filter(Boolean)
        .join(" · ")}
      right={
        <Text style={{ color: colors.ink3, fontSize: 13 }}>
          {clock(secondsOf(run))}
        </Text>
      }
      end="right"
      onPress={() => nav.navigate("RunView", { id: run.id })}
    />
  );
}
