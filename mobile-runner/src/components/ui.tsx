// The building blocks every screen uses, so they all look and behave the same:
// the header with Back, rows, buttons that light up when pressed, text boxes,
// the line that shows what is running, and the message line. Sheets and
// dropdowns are in sheets.tsx.

import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import {
  ActivityIndicator,
  Animated,
  Easing,
  KeyboardAvoidingView,
  Pressable,
  RefreshControl,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type TextInputInstance,
  type TextInputProps,
  type ViewInstance,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useIsFocused, useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Icon, Logo, type IconName } from "../icons";
import { toneColor, type Tone } from "../theme";
import type { Root } from "../navigation";
import type { Run } from "../api";
import { useRunner, nameOf } from "../store";
import { clock, isActive, OUTCOMES, secondsOf } from "../runs";
import { useTick } from "../hooks";
import { useStyles } from "./styles";
import { KeyboardScroll, useFormButton, useTypingBox } from "./keyboard";

// Moving between screens, typed.
export const useNav = () => useNavigation<NativeStackNavigationProp<Root>>();

// --- A whole screen ----------------------------------------------------------

// A screen: the header, its content, the line that shows what is running, and
// the message line over the bottom of the content. `back` is off only on the
// Dashboard; `logo` is on for the six tabs.
export function Screen({
  title,
  testID,
  back = true,
  logo = false,
  strip = true,
  onRefresh,
  refreshing = false,
  children,
}: {
  title: string;
  testID: string;
  back?: boolean;
  logo?: boolean;
  strip?: boolean;
  onRefresh?: () => void;
  refreshing?: boolean;
  children: ReactNode;
}) {
  const { colors, styles } = useStyles();
  const insets = useSafeAreaInsets();
  const nav = useNav();
  // Back to the screen the user came from, or the Dashboard when there is none
  // (a tab opened first).
  const goBack = () =>
    nav.canGoBack()
      ? nav.goBack()
      : nav.navigate("Tabs", { screen: "Dashboard" });
  return (
    <KeyboardAvoidingView style={styles.screen} behavior="padding">
      <View style={[styles.header, { marginTop: insets.top }]}>
        {back ? (
          <Pressable
            testID="header-back"
            accessibilityRole="button"
            accessibilityLabel="Back"
            onPress={goBack}
            style={({ pressed }) => [
              styles.back,
              pressed && { backgroundColor: colors.accent },
            ]}
          >
            {({ pressed }) => (
              <Icon
                name="back"
                size={22}
                weight={2.2}
                color={pressed ? colors.accentInk : colors.ink}
              />
            )}
          </Pressable>
        ) : null}
        {logo ? <Logo color={colors.logo} /> : null}
        <Text
          style={[styles.title, !logo && styles.titleSmall]}
          numberOfLines={1}
          accessibilityRole="header"
          testID="header-title"
        >
          {title}
        </Text>
        {onRefresh ? (
          <RoundButton
            testID="header-refresh"
            label="Refresh"
            icon="refresh"
            busy={refreshing}
            onPress={onRefresh}
          />
        ) : null}
      </View>
      <View style={styles.fill} testID={testID}>
        {children}
        <Toast lift={logo ? 0 : insets.bottom} />
      </View>
      {strip ? <LiveStrip /> : null}
    </KeyboardAvoidingView>
  );
}

// Pulling down at the very top loads the screen again, on every screen that
// has something to load (Asaf, 2026-12-19). Spread what it gives on the
// screen's list; `onMove` hears how far the list is scrolled.
//
// The pull counts only when the list was already resting at the top before the
// finger touched it. Left alone, Android takes any swipe that brings a list
// back to its top as a pull, so every scroll down and up refreshed the screen
// (found by Asaf the same day). So the pull is off while the list is scrolled,
// and comes back a moment after it has stopped at the top: a quick second flick
// on the way up is not a pull either, and a real pull never waits.
const REST_MS = 300;
export function usePull(
  refreshing: boolean,
  onRefresh: () => void,
  onMove?: (y: number) => void,
) {
  const { colors } = useStyles();
  const [resting, setResting] = useState(true);
  const held = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stop = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(() => stop, []);
  // Where the list is now: away from the top, or at it with no finger on it.
  // Android reports the same stop twice; the first one counts.
  const at = (y: number) => {
    if (y > 0) {
      stop();
      setResting(false);
    } else if (!held.current && !timer.current) {
      timer.current = setTimeout(() => {
        timer.current = null;
        setResting(true);
      }, REST_MS);
    }
  };
  type Scrolled = NativeSyntheticEvent<NativeScrollEvent>;
  const where = (event: Scrolled) => event.nativeEvent.contentOffset.y;
  return {
    refreshControl: (
      <RefreshControl
        enabled={resting || refreshing}
        refreshing={refreshing}
        onRefresh={onRefresh}
        colors={[colors.ink]}
        progressBackgroundColor={colors.surface3}
      />
    ),
    scrollEventThrottle: 16,
    onScroll: (event: Scrolled) => {
      onMove?.(where(event));
      at(where(event));
    },
    onScrollBeginDrag: () => {
      held.current = true;
      stop();
    },
    onScrollEndDrag: (event: Scrolled) => {
      held.current = false;
      at(where(event));
    },
    onMomentumScrollEnd: (event: Scrolled) => at(where(event)),
  };
}

// A screen's scrolling content, in a column that stays readable on a wide
// screen. `lift` leaves room for Android's own bar, on screens with no tabs.
export function Page({
  children,
  lift = false,
  refreshing,
  onRefresh,
  testID,
}: {
  children: ReactNode;
  lift?: boolean;
  refreshing?: boolean;
  onRefresh?: () => void;
  testID?: string;
}) {
  const { styles } = useStyles();
  const insets = useSafeAreaInsets();
  const pull = usePull(!!refreshing, onRefresh ?? (() => {}));
  return (
    <KeyboardScroll
      testID={testID}
      style={styles.fill}
      contentContainerStyle={{
        paddingBottom: 28 + (lift ? insets.bottom : 0),
      }}
      keyboardShouldPersistTaps="handled"
      {...(onRefresh ? pull : {})}
    >
      <View style={styles.column}>{children}</View>
    </KeyboardScroll>
  );
}

// A round button with only an icon; a spinner while it works.
export function RoundButton({
  testID,
  label,
  icon,
  onPress,
  busy,
}: {
  testID: string;
  label: string;
  icon: IconName;
  onPress: () => void;
  busy?: boolean;
}) {
  const { colors, styles } = useStyles();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ busy: !!busy }}
      onPress={onPress}
      disabled={busy}
      style={({ pressed }) => [
        styles.round,
        pressed && { backgroundColor: colors.surface3 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={colors.ink2} size="small" />
      ) : (
        <Icon name={icon} color={colors.ink2} />
      )}
    </Pressable>
  );
}

// --- Words and lines -----------------------------------------------------------

// A heading over a part of a screen, with a number or a link on the right.
export function Heading({
  title,
  note,
  link,
  onLink,
  linkTestID,
}: {
  title: string;
  note?: string;
  link?: string;
  onLink?: () => void;
  linkTestID?: string;
}) {
  const { styles } = useStyles();
  return (
    <View style={styles.heading}>
      <Text style={styles.headingText} accessibilityRole="header">
        {title}
      </Text>
      {note ? <Text style={styles.small}>{note}</Text> : null}
      {link ? (
        <Pressable
          testID={linkTestID}
          accessibilityRole="button"
          onPress={onLink}
          hitSlop={12}
          style={({ pressed }) => pressed && { opacity: 0.5 }}
        >
          <Text style={styles.link}>{link}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// A quiet line of explanation.
export function Lede({
  children,
  testID,
}: {
  children: ReactNode;
  testID?: string;
}) {
  const { styles } = useStyles();
  return (
    <Text style={styles.lede} testID={testID}>
      {children}
    </Text>
  );
}

// What went wrong, read out by screen readers.
export function ErrorText({
  testID,
  text,
}: {
  testID: string;
  text: string | null | undefined;
}) {
  const { styles } = useStyles();
  return text ? (
    <Text testID={testID} accessibilityLiveRegion="polite" style={styles.error}>
      {text}
    </Text>
  ) : null;
}

// A list with nothing in it, and a part still being asked for.
export function Empty({
  children,
  testID,
}: {
  children: ReactNode;
  testID?: string;
}) {
  const { styles } = useStyles();
  return (
    <Text style={styles.empty} testID={testID}>
      {children}
    </Text>
  );
}
export function Loading() {
  const { colors, styles } = useStyles();
  return (
    <View style={styles.loading} testID="loading">
      <ActivityIndicator color={colors.ink2} />
    </View>
  );
}

// A group of thin lines, with a line over the first.
export function Rows({ children }: { children: ReactNode }) {
  const { styles } = useStyles();
  return <View style={styles.rows}>{children}</View>;
}

// One thin line: its icon, its name, a quieter line under it, and what sits on
// the right. Pressing it does one thing, when it does anything.
export function Row({
  testID,
  icon,
  tone = "plain",
  title,
  sub,
  right,
  end,
  onPress,
  label,
}: {
  testID?: string;
  icon?: IconName;
  tone?: Tone;
  title: string;
  sub?: ReactNode;
  right?: ReactNode;
  end?: IconName;
  onPress?: () => void;
  label?: string;
}) {
  const { colors, styles } = useStyles();
  const inside = (
    <>
      {icon ? (
        <View style={styles.rowIcon}>
          <Icon name={icon} color={toneColor(colors, tone)} />
        </View>
      ) : null}
      <View style={styles.grow}>
        <Text style={styles.rowTitle}>{title}</Text>
        {sub ? <Text style={styles.rowSub}>{sub}</Text> : null}
      </View>
      {right}
      {end ? <Icon name={end} size={18} color={colors.ink3} /> : null}
    </>
  );
  return onPress ? (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        pressed && { backgroundColor: colors.surface3 },
      ]}
    >
      {inside}
    </Pressable>
  ) : (
    <View testID={testID} style={styles.row}>
      {inside}
    </View>
  );
}

// "Branch   main" lines. An empty value's line is left out.
export function Facts({
  items,
  testID,
}: {
  items: { name: string; value: string; mono?: boolean; testID?: string }[];
  testID?: string;
}) {
  const { styles } = useStyles();
  return (
    <View testID={testID}>
      {items
        .filter((item) => item.value)
        .map((item) => (
          <View key={item.name} style={styles.fact}>
            <Text style={styles.factName}>{item.name}</Text>
            <Text
              style={[styles.factValue, item.mono && styles.mono]}
              testID={item.testID}
              selectable
            >
              {item.value}
            </Text>
          </View>
        ))}
    </View>
  );
}

// How a run stands, as a small coloured label with its icon.
export function OutcomePill({ run }: { run: Run }) {
  const { colors, styles } = useStyles();
  const { label, icon, tone } = OUTCOMES[run.outcome];
  const key = tone as "ok" | "bad" | "warn" | "info" | "infra";
  const ink = colors[`${key}Text`];
  return (
    <View
      style={[
        styles.pill,
        {
          backgroundColor: colors[`${key}Soft`],
          borderColor: colors[`${key}Line`],
        },
      ]}
    >
      <Icon name={icon} size={16} color={ink} />
      <Text style={[styles.pillText, { color: ink }]} testID="run-view-outcome">
        {label}
      </Text>
    </View>
  );
}

// A small outlined word ("Administrator").
export function Tag({ text, testID }: { text: string; testID?: string }) {
  const { styles } = useStyles();
  return (
    <Text style={styles.tag} testID={testID}>
      {text}
    </Text>
  );
}

// The four numbers at the top of Dashboard and Reports, two by two.
type Tile = {
  name: string;
  value: string;
  note: string;
  testID: string;
  onPress?: () => void;
};
export function Tiles({ items }: { items: Tile[] }) {
  const { colors, styles } = useStyles();
  const one = (item: Tile) => (
    <Pressable
      key={item.name}
      testID={item.testID}
      accessibilityRole={item.onPress ? "button" : undefined}
      accessibilityLabel={`${item.name}: ${item.value}. ${item.note}`}
      disabled={!item.onPress}
      onPress={item.onPress}
      style={({ pressed }) => [
        styles.tile,
        pressed && { backgroundColor: colors.surface3 },
      ]}
    >
      <Text style={styles.tileName}>{item.name}</Text>
      <Text style={styles.tileValue} testID={`${item.testID}-value`}>
        {item.value}
      </Text>
      <Text style={styles.tileNote}>{item.note}</Text>
    </Pressable>
  );
  return (
    <View style={styles.tiles}>
      <View style={styles.tileRow}>{items.slice(0, 2).map(one)}</View>
      <View style={styles.tileRow}>{items.slice(2).map(one)}</View>
    </View>
  );
}

// --- Buttons and boxes -----------------------------------------------------------

// A button: the main one is filled, the others are outlined; `danger` stops or
// deletes. A spinner while it works, and it can't be pressed twice meanwhile.
export function Button({
  testID,
  title,
  onPress,
  kind = "plain",
  icon,
  busy,
  disabled,
  style,
}: {
  testID: string;
  title: string;
  onPress: () => void;
  kind?: "main" | "plain" | "danger";
  icon?: IconName;
  busy?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, styles } = useStyles();
  // The button stays above the keyboard while the box over it is in use.
  const self = useRef<ViewInstance>(null);
  useFormButton(self, kind === "main");
  // The text on it, and its colour while a finger is on it.
  const ink = {
    main: colors.accentInk,
    plain: colors.ink,
    danger: colors.badText,
  }[kind];
  const lit = {
    main: colors.accentPressed,
    plain: colors.surface3,
    danger: colors.badLine,
  }[kind];
  return (
    <Pressable
      ref={self}
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: !!disabled || !!busy, busy: !!busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [
        styles.button,
        kind === "main" && styles.buttonMain,
        kind === "danger" && styles.buttonDanger,
        pressed && { backgroundColor: lit, borderColor: colors.accentLine },
        disabled && { opacity: 0.45 },
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <>
          {icon ? <Icon name={icon} size={19} color={ink} /> : null}
          <Text style={[styles.buttonText, { color: ink }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

// A text box with its name over it and a hint under it. `ref` reaches the box,
// so a form can move on to the next one. `secret` hides what is typed behind
// dots, with an eye button that shows it: an extra space is impossible to see
// behind dots (Asaf, 2026-12-19).
export function Field({
  label,
  hint,
  testID,
  ref,
  secret = false,
  ...input
}: {
  label: string;
  hint?: string;
  testID: string;
  secret?: boolean;
  ref?: Ref<TextInputInstance>;
} & TextInputProps) {
  const { colors, styles } = useStyles();
  const [on, setOn] = useState(false);
  const [seen, setSeen] = useState(false);
  const box = useTypingBox();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <View
        style={[
          styles.box,
          styles.search,
          on && { borderColor: colors.accent },
          secret && { paddingRight: 0 },
        ]}
      >
        <TextInput
          ref={ref}
          testID={testID}
          accessibilityLabel={label}
          disableFullscreenUI
          autoCapitalize="none"
          autoCorrect={false}
          placeholderTextColor={colors.ink3}
          secureTextEntry={secret && !seen}
          style={styles.searchInput}
          {...input}
          onFocus={(event) => {
            setOn(true);
            box.typing();
            input.onFocus?.(event);
          }}
          onBlur={(event) => {
            setOn(false);
            box.done();
            input.onBlur?.(event);
          }}
        />
        {secret ? (
          <RoundButton
            testID={`${testID}-show`}
            label={seen ? "Hide the password" : "Show the password"}
            icon={seen ? "hidden" : "eye"}
            onPress={() => setSeen(!seen)}
          />
        ) : null}
      </View>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
    </View>
  );
}

// A search box, with a button that empties it.
export function SearchBox({
  testID,
  value,
  onChange,
  placeholder,
  style,
}: {
  testID: string;
  value: string;
  onChange: (text: string) => void;
  placeholder: string;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors, styles } = useStyles();
  const [on, setOn] = useState(false);
  return (
    <View
      style={[
        styles.box,
        styles.search,
        on && { borderColor: colors.accent },
        style,
      ]}
    >
      <Icon name="search" color={colors.ink3} />
      <TextInput
        testID={testID}
        accessibilityLabel={placeholder}
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.ink3}
        autoCapitalize="none"
        autoCorrect={false}
        disableFullscreenUI
        returnKeyType="search"
        onFocus={() => setOn(true)}
        onBlur={() => setOn(false)}
        style={styles.searchInput}
      />
      {value ? (
        <Pressable
          testID={`${testID}-clear`}
          accessibilityRole="button"
          accessibilityLabel="Clear the search"
          hitSlop={12}
          onPress={() => onChange("")}
        >
          <Icon name="x" size={18} color={colors.ink2} />
        </Pressable>
      ) : null}
    </View>
  );
}

// A row of choices where one is chosen, each lit when chosen or pressed.
export function Segments<T extends string>({
  testID,
  options,
  value,
  onChange,
  small,
}: {
  testID: string;
  options: { value: T; label: string; note?: string }[];
  value: T;
  onChange: (next: T) => void;
  small?: boolean;
}) {
  const { colors, styles } = useStyles();
  return (
    <View style={styles.segments}>
      {options.map((option) => {
        const on = option.value === value;
        const ink = on && { color: colors.accentInk };
        return (
          <Pressable
            key={option.value}
            testID={`${testID}-${option.value}`}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [
              styles.segment,
              small ? styles.segmentSmall : styles.segmentWide,
              pressed && { backgroundColor: colors.surface3 },
              on && { backgroundColor: colors.accent },
            ]}
          >
            <Text style={[styles.segmentText, ink]} numberOfLines={1}>
              {option.label}
            </Text>
            {option.note ? (
              <Text style={[styles.segmentNote, ink]}>{option.note}</Text>
            ) : null}
          </Pressable>
        );
      })}
    </View>
  );
}

// --- What is running, and messages -------------------------------------------------

// A dot that fades in and out while something runs.
export function PulsingDot({ color }: { color: string }) {
  const { styles } = useStyles();
  const fade = useRef<Animated.Value | null>(null);
  if (!fade.current) {
    const value = new Animated.Value(1);
    const to = (toValue: number) =>
      Animated.timing(value, {
        toValue,
        duration: 700,
        easing: Easing.inOut(Easing.ease),
        useNativeDriver: true,
      });
    Animated.loop(Animated.sequence([to(0.3), to(1)])).start();
    fade.current = value;
  }
  return (
    <Animated.View
      style={[styles.dot, { backgroundColor: color, opacity: fade.current }]}
    />
  );
}

// The line over the tabs that shows the run going now, on every screen. One
// run opens its own screen; more than one opens History with only those.
function LiveStrip() {
  const { colors, styles } = useStyles();
  const nav = useNav();
  const focused = useIsFocused();
  const runs = useRunner((state) => state.runs);
  const flows = useRunner((state) => state.flows);
  const going = (runs ?? []).filter(isActive);
  useTick(focused && going.length > 0);
  if (!going.length) return null;
  const [run] = going;
  const many = going.length > 1;
  const open = () =>
    many
      ? nav.navigate("Tabs", {
          screen: "History",
          params: { filter: "active" },
        })
      : nav.navigate("RunView", { id: run.id });
  return (
    <Pressable
      testID="live-runs"
      accessibilityRole="button"
      onPress={open}
      style={({ pressed }) => [
        styles.live,
        pressed && { backgroundColor: colors.surface3 },
      ]}
    >
      <PulsingDot color={colors.info} />
      <View style={styles.grow}>
        <Text style={styles.liveTitle} numberOfLines={1}>
          {many ? `${going.length} runs are going` : nameOf(flows, run)}
        </Text>
        <Text style={styles.liveSub}>
          {many ? "Tap to see them" : `${OUTCOMES[run.outcome].label} now`}
        </Text>
      </View>
      <Text style={styles.liveClock}>{clock(secondsOf(run))}</Text>
    </Pressable>
  );
}

// The message line: what just happened, over the bottom of the screen in view.
// `lift` keeps it clear of Android's own bar, on screens with no tabs.
function Toast({ lift }: { lift: number }) {
  const { colors, styles } = useStyles();
  const toast = useRunner((state) => state.toast);
  const focused = useIsFocused();
  if (!toast || !focused) return null;
  return (
    <View style={[styles.toast, { bottom: 12 + lift }]} pointerEvents="none">
      <Icon name={toast.icon} color={toneColor(colors, toast.tone)} />
      <Text
        style={styles.toastText}
        testID="toast"
        accessibilityLiveRegion="polite"
      >
        {toast.text}
      </Text>
    </View>
  );
}
