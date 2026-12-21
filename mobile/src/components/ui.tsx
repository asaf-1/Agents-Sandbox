// The building blocks every screen uses, so every screen fits every phone the
// same way: clear of the clock bar (safe area), a comfortable column on a
// tablet or a sideways phone (MAX_WIDTH), buttons a thumb can hit (48 high at
// least), forms that move up for the keyboard, and pull-to-refresh where
// asked. Text follows the size set in Android's settings.

// React, the phone's screen parts, the safe area, and the icon type.
import { useEffect, useRef, useState, type ReactNode, type Ref } from "react";
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  TextInput,
  View,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type TextInputInstance,
  type TextInputProps,
  type ViewInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  ChevronLeft,
  ChevronRight,
  type LucideIcon,
} from "lucide-react-native";
// The app's colours, fonts and widest column.
import { colors, fonts, MAX_WIDTH } from "../theme";
// The box in use and its form's button stay above the keyboard.
import { KeyboardScroll, useFormButton, useTypingBox } from "./keyboard";

// --- A whole screen ----------------------------------------------------------------

// Pull to refresh, only when the screen was already resting at the top before
// the finger touched it. Left alone, Android takes any swipe that brings a
// screen back to its top as a pull, so every scroll down and up asked the bank
// again (2026-12-20; the same fix as mobile-runner/src/components/ui.tsx). The
// pull is off while the screen is scrolled, and comes back a moment after it has
// stopped at the top.
const REST_MS = 300;
function usePull(refreshing: boolean, onRefresh?: () => void) {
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
  if (!onRefresh) return {};
  return {
    refreshControl: (
      <RefreshControl
        enabled={resting || refreshing}
        refreshing={refreshing}
        onRefresh={onRefresh}
        colors={[colors.violet]}
        progressBackgroundColor={colors.surfaceSolid}
      />
    ),
    scrollEventThrottle: 16,
    onScroll: (event: Scrolled) => at(where(event)),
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

// A screen: its header on top (clear of the clock bar), then content that
// scrolls, moves up for the keyboard, and refreshes when pulled down. `bar`
// sits under the content, right above the keyboard while it is up.
export function Screen({
  testID,
  header,
  children,
  refreshing,
  onRefresh,
  bar,
}: {
  testID: string;
  header?: ReactNode;
  children: ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  bar?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const pull = usePull(!!refreshing, onRefresh);
  return (
    <KeyboardAvoidingView style={styles.fill} behavior="padding">
      <View style={[styles.top, { paddingTop: insets.top }]}>{header}</View>
      <KeyboardScroll
        testID={testID}
        style={styles.fill}
        contentContainerStyle={styles.scroll}
        keyboardShouldPersistTaps="handled"
        {...pull}
      >
        <View style={styles.column}>{children}</View>
      </KeyboardScroll>
      {bar ? (
        <View style={styles.bar} testID={`${testID}-bar`}>
          <View style={styles.column}>{bar}</View>
        </View>
      ) : null}
    </KeyboardAvoidingView>
  );
}

// The bar at the top: Back (when there is somewhere to go back to), the
// screen's title, and an optional button on the right.
export function Header({
  title,
  onBack,
  right,
  titleTestID,
}: {
  title: string;
  onBack?: () => void;
  right?: ReactNode;
  titleTestID?: string;
}) {
  return (
    <View style={styles.header}>
      {onBack ? (
        <Pressable
          testID="header-back"
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={onBack}
          style={styles.iconButton}
        >
          <ChevronLeft color={colors.text} size={24} />
        </Pressable>
      ) : null}
      <Text style={styles.headerTitle} testID={titleTestID} numberOfLines={1}>
        {title}
      </Text>
      {right}
    </View>
  );
}

// --- Rows and sections -----------------------------------------------------------------

// A small heading over a group of rows ("ACCOUNTS").
export function Section({ children }: { children: string }) {
  return <Text style={styles.section}>{children.toUpperCase()}</Text>;
}

// An icon in a rounded square, at the start of a row.
export function Badge({
  icon: Icon,
  color,
}: {
  icon: LucideIcon;
  color?: string;
}) {
  return (
    <View style={styles.badge}>
      <Icon color={color ?? colors.text} size={20} />
    </View>
  );
}

// One thin line in a list: its icon, a title, a quieter line under it, and
// what sits on the right (an amount, a switch). It can be pressed when it
// leads somewhere; a chevron says so.
export function Row({
  testID,
  icon,
  iconColor,
  title,
  subtitle,
  right,
  onPress,
  chevron,
  wrapSubtitle,
  accessibilityLabel,
}: {
  testID?: string;
  icon?: LucideIcon;
  iconColor?: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  chevron?: boolean;
  wrapSubtitle?: boolean;
  accessibilityLabel?: string;
}) {
  const body = (
    <>
      {icon ? <Badge icon={icon} color={iconColor} /> : null}
      <View style={styles.grow}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? (
          <Text
            style={styles.rowSubtitle}
            numberOfLines={wrapSubtitle ? undefined : 1}
          >
            {subtitle}
          </Text>
        ) : null}
      </View>
      {right}
      {chevron ? <ChevronRight color={colors.text3} size={20} /> : null}
    </>
  );
  return onPress ? (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      {body}
    </Pressable>
  ) : (
    <View testID={testID} style={styles.row}>
      {body}
    </View>
  );
}

// An amount on the right of a row, green when money came in.
export function Amount({
  cents,
  text,
  testID,
}: {
  cents: number;
  text: string;
  testID?: string;
}) {
  return (
    <Text testID={testID} style={[styles.amount, cents > 0 && styles.up]}>
      {text}
    </Text>
  );
}

// --- Buttons, fields and switches -----------------------------------------------------

// A button: violet (the main action), ghost (a second choice) or danger (sign
// out). A spinner while it works; it can't be pressed twice meanwhile.
export function Button({
  testID,
  title,
  onPress,
  kind = "primary",
  icon: Icon,
  busy,
  disabled,
}: {
  testID: string;
  title: string;
  onPress: () => void;
  kind?: "primary" | "ghost" | "danger";
  icon?: LucideIcon;
  busy?: boolean;
  disabled?: boolean;
}) {
  const color = kind === "danger" ? colors.down : colors.text;
  // The button stays above the keyboard while the box over it is in use.
  const self = useRef<ViewInstance>(null);
  useFormButton(self, kind === "primary");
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
        kind === "primary" && styles.buttonPrimary,
        kind === "ghost" && styles.buttonGhost,
        kind === "danger" && styles.buttonDanger,
        (pressed || busy || disabled) && styles.pressed,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={colors.text} />
      ) : (
        <>
          {Icon ? <Icon color={color} size={18} /> : null}
          <Text style={[styles.buttonText, { color }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

// A small button that sits at the end of a list line (Delete, Cancel), still
// big enough for a thumb (44 high).
export function SmallButton({
  testID,
  title,
  label,
  onPress,
  danger,
  icon: Icon,
}: {
  testID: string;
  title: string;
  label?: string;
  onPress: () => void;
  danger?: boolean;
  icon?: LucideIcon;
}) {
  const color = danger ? colors.down : colors.text;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label ?? title}
      onPress={onPress}
      hitSlop={6}
      style={({ pressed }) => [
        styles.small,
        danger && styles.buttonDanger,
        pressed && styles.pressed,
      ]}
    >
      {Icon ? <Icon color={color} size={16} /> : null}
      {title ? (
        <Text style={[styles.smallText, { color }]}>{title}</Text>
      ) : null}
    </Pressable>
  );
}

// A labelled text box. The full-screen keyboard Android shows on a sideways
// phone is turned off, so the app stays in view. `ref` reaches the box itself,
// so a form can move the cursor to it (the keyboard's Next key).
export function Field({
  label,
  testID,
  style,
  ref,
  ...input
}: {
  label: string;
  testID: string;
  ref?: Ref<TextInputInstance>;
} & TextInputProps) {
  const box = useTypingBox();
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        ref={ref}
        testID={testID}
        accessibilityLabel={label}
        disableFullscreenUI
        placeholderTextColor={colors.text3}
        style={[styles.input, style]}
        {...input}
        onFocus={(event) => {
          box.typing();
          input.onFocus?.(event);
        }}
        onBlur={(event) => {
          box.done();
          input.onBlur?.(event);
        }}
      />
    </View>
  );
}

// An on/off switch, read out as a switch by screen readers.
export function Toggle({
  testID,
  value,
  label,
  onChange,
  disabled,
}: {
  testID: string;
  value: boolean;
  label: string;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      onPress={() => onChange(!value)}
      disabled={disabled}
      hitSlop={8}
      style={[
        styles.switch,
        value && styles.switchOn,
        disabled && styles.pressed,
      ]}
    >
      <View style={[styles.knob, value && styles.knobOn]} />
    </Pressable>
  );
}

// --- Choices and lines -------------------------------------------------------------

// One choice of several (an account, a payee, a term): a round mark, an
// optional icon, a title and a quieter line. Read out as a radio button.
export function Choice({
  testID,
  chosen,
  title,
  subtitle,
  icon,
  onPress,
}: {
  testID: string;
  chosen: boolean;
  title: string;
  subtitle?: string;
  icon?: LucideIcon;
  onPress: () => void;
}) {
  return (
    <Pressable
      testID={testID}
      accessibilityRole="radio"
      accessibilityState={{ selected: chosen }}
      accessibilityLabel={subtitle ? `${title}, ${subtitle}` : title}
      onPress={onPress}
      style={[styles.choice, chosen && styles.choiceOn]}
    >
      <View style={[styles.radio, chosen && styles.radioOn]} />
      {icon ? <Badge icon={icon} /> : null}
      <View style={styles.grow}>
        <Text style={styles.rowTitle}>{title}</Text>
        {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
      </View>
    </Pressable>
  );
}

// One "label ... value" line of a check screen or a receipt.
export function Line({
  label,
  value,
  testID,
  small,
}: {
  label: string;
  value: string;
  testID?: string;
  small?: boolean;
}) {
  return (
    <View style={styles.line}>
      <Text style={text.small}>{label}</Text>
      <Text
        style={[styles.lineValue, small && styles.lineValueSmall]}
        testID={testID}
        selectable
      >
        {value}
      </Text>
    </View>
  );
}

// A row of buttons where one is chosen (a filter, a range, buy or sell).
export function Segments<T extends string>({
  testID,
  options,
  value,
  onChange,
}: {
  testID: string;
  options: { value: T; label: string }[];
  value: T;
  onChange: (next: T) => void;
}) {
  return (
    <View style={styles.segments}>
      {options.map((option) => {
        const on = option.value === value;
        return (
          <Pressable
            key={option.value}
            testID={`${testID}-${option.value}`}
            accessibilityRole="button"
            accessibilityState={{ selected: on }}
            onPress={() => onChange(option.value)}
            // Lit when chosen, and while a finger is on it.
            style={({ pressed }) => [
              styles.segment,
              (on || pressed) && styles.segmentOn,
            ]}
          >
            <Text style={[styles.segmentText, on && styles.segmentTextOn]}>
              {option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// --- Messages ------------------------------------------------------------------------------

// An explanation nobody should miss: the purple frame the website uses, a
// one-line lead, then one short line per point.
export function Note({ lead, lines }: { lead: string; lines: string[] }) {
  return (
    <View style={styles.note}>
      <Text style={styles.noteLead}>{lead}</Text>
      {lines.map((line) => (
        <Text key={line} style={styles.noteLine}>
          {line}
        </Text>
      ))}
    </View>
  );
}

// The bank's message when something failed, read out by screen readers.
export function ErrorText({
  testID,
  message,
}: {
  testID: string;
  message: string | null;
}) {
  if (!message) return null;
  return (
    <Text testID={testID} accessibilityLiveRegion="polite" style={styles.error}>
      {message}
    </Text>
  );
}

// An empty list: its icon, what is missing, and what to do about it.
export function Empty({
  testID,
  icon,
  title,
  text,
  children,
}: {
  testID: string;
  icon: LucideIcon;
  title: string;
  text: string;
  children?: ReactNode;
}) {
  return (
    <View testID={testID} style={styles.empty}>
      <Badge icon={icon} />
      <Text style={styles.rowTitle}>{title}</Text>
      <Text style={[styles.rowSubtitle, styles.center]}>{text}</Text>
      {children}
    </View>
  );
}

// A screen still asking the bank.
export function Loading({ testID }: { testID: string }) {
  return (
    <View testID={testID} style={styles.loading}>
      <ActivityIndicator color={colors.violetSoft} />
    </View>
  );
}

// Shared text styles the screens use directly.
export const text = StyleSheet.create({
  big: {
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 34,
    letterSpacing: -0.5,
  },
  title: { color: colors.text, fontFamily: fonts.display, fontSize: 28 },
  lead: { color: colors.text2, fontFamily: fonts.regular, fontSize: 15 },
  small: { color: colors.text3, fontFamily: fonts.regular, fontSize: 13 },
});

// The look of the parts above.
const styles = StyleSheet.create({
  fill: { flex: 1, backgroundColor: colors.bg },
  top: { backgroundColor: colors.bg },
  scroll: { flexGrow: 1, paddingBottom: 28 },
  bar: {
    backgroundColor: colors.bg,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.line,
    paddingVertical: 10,
  },
  column: {
    width: "100%",
    maxWidth: MAX_WIDTH,
    alignSelf: "center",
    paddingHorizontal: 18,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    minHeight: 56,
    width: "100%",
    maxWidth: MAX_WIDTH + 8,
    alignSelf: "center",
    paddingHorizontal: 8,
  },
  headerTitle: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.display,
    fontSize: 20,
    paddingHorizontal: 10,
  },
  iconButton: {
    minWidth: 48,
    minHeight: 48,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  section: {
    color: colors.text3,
    fontFamily: fonts.semibold,
    fontSize: 12,
    letterSpacing: 1,
    marginTop: 22,
    marginBottom: 6,
  },
  badge: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.surfaceSolid,
    alignItems: "center",
    justifyContent: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 60,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  pressed: { opacity: 0.6 },
  grow: { flex: 1, minWidth: 0 },
  rowTitle: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  rowSubtitle: {
    color: colors.text3,
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 2,
  },
  amount: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 15,
    fontVariant: ["tabular-nums"],
  },
  up: { color: colors.up },
  button: {
    minHeight: 50,
    borderRadius: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 14,
    paddingHorizontal: 16,
  },
  buttonPrimary: { backgroundColor: colors.violet },
  buttonGhost: { borderWidth: 1, borderColor: colors.lineSolid },
  buttonDanger: { borderWidth: 1, borderColor: "rgba(251,113,133,0.4)" },
  buttonText: { fontFamily: fonts.semibold, fontSize: 16 },
  small: {
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.lineSolid,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 12,
  },
  smallText: { fontFamily: fonts.semibold, fontSize: 14 },
  field: { marginTop: 14 },
  label: {
    color: colors.text2,
    fontFamily: fonts.medium,
    fontSize: 13,
    marginBottom: 6,
  },
  input: {
    minHeight: 50,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.lineSolid,
    backgroundColor: colors.input,
    color: colors.text,
    fontFamily: fonts.regular,
    fontSize: 16,
    paddingHorizontal: 14,
  },
  switch: {
    width: 48,
    height: 28,
    borderRadius: 14,
    backgroundColor: colors.lineSolid,
    padding: 3,
  },
  switchOn: { backgroundColor: colors.violet },
  knob: { width: 22, height: 22, borderRadius: 11, backgroundColor: "#fff" },
  knobOn: { transform: [{ translateX: 20 }] },
  note: {
    borderWidth: 1,
    borderLeftWidth: 3,
    borderColor: colors.violet,
    backgroundColor: colors.violetTint,
    borderRadius: 10,
    padding: 12,
    marginTop: 6,
  },
  noteLead: { color: colors.text, fontFamily: fonts.semibold, fontSize: 14 },
  noteLine: {
    color: colors.text2,
    fontFamily: fonts.regular,
    fontSize: 14,
    marginTop: 2,
  },
  error: {
    color: colors.down,
    fontFamily: fonts.regular,
    fontSize: 14,
    marginTop: 12,
  },
  choice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    borderWidth: 1,
    borderColor: colors.lineSolid,
    borderRadius: 12,
    padding: 10,
    marginTop: 8,
  },
  choiceOn: {
    borderColor: colors.violetSoft,
    backgroundColor: colors.violetTint,
  },
  radio: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 2,
    borderColor: colors.text3,
  },
  radioOn: {
    borderColor: colors.violetSoft,
    backgroundColor: colors.violetSoft,
  },
  line: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  lineValue: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 15,
    flexShrink: 1,
    textAlign: "right",
  },
  lineValueSmall: { fontFamily: fonts.regular, fontSize: 11 },
  segments: { flexDirection: "row", gap: 8, marginTop: 12, marginBottom: 6 },
  segment: {
    flex: 1,
    minHeight: 44,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.lineSolid,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  segmentOn: {
    borderColor: colors.violetSoft,
    backgroundColor: colors.surfaceSolid,
  },
  segmentText: { color: colors.text2, fontFamily: fonts.medium, fontSize: 14 },
  segmentTextOn: { color: colors.text },
  empty: { alignItems: "center", gap: 8, paddingVertical: 36 },
  center: { textAlign: "center" },
  loading: { paddingVertical: 48, alignItems: "center" },
});
