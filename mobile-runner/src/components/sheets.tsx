// Sheets that come up from the bottom: the plain one, the dropdown, and the
// "Run this?" sheet every run starts from.

import { useEffect, useState, type ReactNode } from "react";
import {
  KeyboardAvoidingView,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Icon } from "../icons";
import { fonts, toneColor, type Tone } from "../theme";
import {
  estimate,
  isPhoneFlow,
  labelOf,
  machinesFor,
  summaryOf,
  testsOf,
  type Option,
} from "../catalog";
import { capital, clock, roughly } from "../runs";
import { ask, start, useRunner } from "../store";
import { navigationRef } from "../navigation";
import { Button, ErrorText, Facts, Field, Lede, RoundButton } from "./ui";
import { useStyles } from "./styles";
import { KeyboardScroll } from "./keyboard";

// --- The plain sheet -----------------------------------------------------------

// A sheet with a title. It closes with its X, a press outside it, or Android's
// Back. `footer` is its buttons, which stay in sight while the rest scrolls.
export function Sheet({
  open,
  title,
  onClose,
  children,
  footer,
  testID,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  testID: string;
}) {
  const { colors, styles } = useStyles();
  const insets = useSafeAreaInsets();
  return (
    <Modal
      visible={open}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView style={styles.sheetPlace} behavior="padding">
        <Pressable
          testID="sheet-outside"
          style={[StyleSheet.absoluteFill, { backgroundColor: colors.shade }]}
          onPress={onClose}
          accessible={false}
        />
        <View style={styles.sheet} testID={testID} accessibilityViewIsModal>
          <View style={styles.grab} />
          <View style={styles.sheetTop}>
            <Text
              style={styles.sheetTitle}
              accessibilityRole="header"
              testID="sheet-title"
            >
              {title}
            </Text>
            <RoundButton
              testID="sheet-close"
              label="Close"
              icon="x"
              onPress={onClose}
            />
          </View>
          <KeyboardScroll
            style={styles.sheetScroll}
            contentContainerStyle={{
              paddingHorizontal: 20,
              paddingBottom: footer ? 14 : 18 + insets.bottom,
            }}
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </KeyboardScroll>
          {footer ? (
            <View
              style={[styles.sheetFoot, { paddingBottom: 14 + insets.bottom }]}
            >
              {footer}
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

// --- The dropdown ----------------------------------------------------------------

// A box with the choice, and a sheet with the list. It is lit when something
// other than the first choice is on (not when `marked` is off: a run option
// is a setting, not a filter).
export function Select({
  testID,
  title,
  groups,
  value,
  onChange,
  marked = true,
  style,
}: {
  testID: string;
  title: string;
  groups: { heading?: string; options: (Option & { tone?: Tone })[] }[];
  value: string;
  onChange: (value: string) => void;
  marked?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, styles } = useStyles();
  const [open, setOpen] = useState(false);
  const all = groups.flatMap((group) => group.options);
  const chosen = all.find((option) => option.value === value) ?? all[0];
  const lit = marked && value !== (all[0]?.value ?? "");
  // Close first, then choose, so the screen behind draws its new content.
  const choose = (option: Option) => {
    setOpen(false);
    onChange(option.value);
  };
  return (
    <>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${chosen?.label ?? ""}`}
        onPress={() => setOpen(true)}
        style={({ pressed }) => [
          styles.box,
          styles.select,
          (pressed || lit) && {
            borderColor: colors.accent,
            backgroundColor: colors.accentSoft,
          },
          style,
        ]}
      >
        <Text
          style={[styles.selectText, lit && { fontFamily: fonts.semibold }]}
          numberOfLines={1}
          testID={`${testID}-value`}
        >
          {chosen?.label ?? "—"}
        </Text>
        <Icon name="chevron" size={18} color={colors.ink3} />
      </Pressable>
      <Sheet
        open={open}
        title={title}
        onClose={() => setOpen(false)}
        testID={`${testID}-sheet`}
      >
        {groups.map((group, index) => (
          <View key={index}>
            {group.heading ? (
              <Text style={styles.groupName}>{group.heading}</Text>
            ) : null}
            {group.options.map((option) => {
              const on = option.value === chosen?.value;
              return (
                <Pressable
                  key={option.value}
                  testID={`${testID}-${option.value || "all"}`}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  onPress={() => choose(option)}
                  style={({ pressed }) => [
                    styles.option,
                    pressed && { backgroundColor: colors.surface3 },
                  ]}
                >
                  {option.tone ? (
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: toneColor(colors, option.tone) },
                      ]}
                    />
                  ) : null}
                  <Text
                    style={[
                      styles.optionText,
                      on && { fontFamily: fonts.bold },
                    ]}
                  >
                    {option.label}
                  </Text>
                  {option.note ? (
                    <Text style={styles.small}>{option.note}</Text>
                  ) : null}
                  {on ? <Icon name="check" color={colors.ink} /> : null}
                </Pressable>
              );
            })}
          </View>
        ))}
      </Sheet>
    </>
  );
}

// --- "Run this?" ---------------------------------------------------------------------

// What is about to run, where, and for how long, with a place for a reason.
// Start run opens the new run's screen.
export function RunSheet() {
  const flow = useRunner((state) => state.asking);
  const runs = useRunner((state) => state.runs);
  const options = useRunner((state) => state.options);
  const environments = useRunner((state) => state.environments);
  const [reason, setReason] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  // A fresh sheet each time it opens.
  useEffect(() => {
    if (!flow) return;
    setReason("");
    setProblem("");
    setBusy(false);
  }, [flow]);
  if (!flow) return null;

  // Where, in what, on how many machines, and for about how long.
  const environment = environments.find(
    (one) => one.name === options.environment,
  );
  const machines = machinesFor(flow, Number(options.shards) || undefined);
  const time = estimate(flow, runs ?? [], machines);
  const inBrowser = flow.runner !== "k6" && flow.runner !== "vitest";
  const facts = [
    { name: "Tests", value: testsOf(flow), testID: "run-confirm-tests" },
    {
      name: "Where",
      value:
        options.targetUrl ||
        environment?.label ||
        environment?.name ||
        "The pipeline's own build",
      testID: "run-confirm-where",
    },
    {
      name: "Device",
      value: isPhoneFlow(flow) ? "An Android emulator on the runner" : "",
    },
    {
      name: "Browser",
      value: isPhoneFlow(flow)
        ? ""
        : flow.runner === "pytest"
          ? "Chromium (the Python suite's own)"
          : inBrowser
            ? capital(options.browser)
            : "None",
      testID: "run-confirm-browser",
    },
    {
      name: "Machines",
      value:
        machines === 1
          ? "1 (this one does not split)"
          : `${machines}${options.shards ? "" : " (auto)"}`,
      testID: "run-confirm-shards",
    },
    {
      name: "Takes",
      value:
        capital(roughly(time.seconds)) +
        (time.lastTime
          ? ` (last time: ${clock(time.seconds)})`
          : " (estimate)"),
      testID: "run-confirm-estimate",
    },
  ];

  // Start it, then open its screen. A refusal stays on the sheet.
  const go = async () => {
    setBusy(true);
    setProblem("");
    try {
      const id = await start(flow, reason);
      ask(null);
      if (id !== null) navigationRef.navigate("RunView", { id });
      else navigationRef.navigate("Tabs", { screen: "History" });
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  };
  return (
    <Sheet
      open
      testID="run-confirm"
      title={`Run ${labelOf(flow)}?`}
      onClose={() => ask(null)}
      footer={
        <>
          <Button
            testID="run-confirm-cancel"
            title="Not now"
            onPress={() => ask(null)}
            style={{ flex: 1 }}
          />
          <Button
            testID="run-confirm-start"
            title="Start run"
            kind="main"
            busy={busy}
            onPress={go}
            style={{ flex: 1 }}
          />
        </>
      }
    >
      <Lede>{summaryOf(flow)}</Lede>
      {flow.warning ? <Lede>{flow.warning}</Lede> : null}
      <View style={{ marginTop: 6, marginBottom: 18 }}>
        <Facts items={facts} />
      </View>
      <Field
        testID="run-confirm-reason"
        label="Reason (optional)"
        placeholder="Why this run?"
        value={reason}
        onChangeText={setReason}
        maxLength={200}
        autoCapitalize="sentences"
        hint="It runs on GitHub Actions. Closing the app does not stop it."
      />
      <ErrorText testID="run-confirm-error" text={problem} />
    </Sheet>
  );
}
