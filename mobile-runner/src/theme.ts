// The app's look: the test runner page's own colours and fonts
// (test-runner/public/styles.css), black and white with Asaf's purple logo.
// Green, red, yellow and blue only ever mean passed, failed, flaky or
// cancelled, and running. Dark and light are both here; the theme chosen in
// Settings (System, Light or Dark) picks one.

// The phone's own dark or light setting, and the choice the user made.
import { useColorScheme } from "react-native";
import { useRunner } from "./store";

// The dark colours. Each name says what it is for.
const dark = {
  // Backgrounds, from the page up to a pressed button, and text boxes.
  bg: "#0a0a0a",
  surface: "#121212",
  surface2: "#181818",
  surface3: "#202020",
  inset: "#0e0e0e",
  field: "#0e0e0e",
  // Lines between things, and round them. Solid colours, not see-through white:
  // after a switch of theme Android drew see-through lines twice as thick
  // (2026-12-20).
  line: "#1f1f1f",
  lineStrong: "#373737",
  // Text, from the strongest to the quietest.
  ink: "#f5f5f5",
  ink2: "#b8b8b8",
  ink3: "#8f8f8f",
  // The main button and the chosen thing, and the text on them.
  accent: "#f5f5f5",
  accentPressed: "#d4d4d4",
  accentInk: "#0a0a0a",
  accentSoft: "rgba(255,255,255,0.08)",
  accentLine: "rgba(255,255,255,0.35)",
  logo: "#b181f0",
  cyan: "#22d3ee",
  // Passed.
  ok: "#34d399",
  okText: "#86efac",
  okSoft: "rgba(52,211,153,0.14)",
  okLine: "rgba(52,211,153,0.42)",
  // Failed, and buttons that stop or delete.
  bad: "#fb7185",
  badText: "#fda4af",
  badSoft: "rgba(251,113,133,0.14)",
  badLine: "rgba(251,113,133,0.45)",
  // Flaky, and cancelled.
  warn: "#fbbf24",
  warnText: "#fde68a",
  warnSoft: "rgba(251,191,36,0.13)",
  warnLine: "rgba(251,191,36,0.4)",
  // Running, and queued.
  info: "#60a5fa",
  infoText: "#93c5fd",
  infoSoft: "rgba(96,165,250,0.13)",
  infoLine: "rgba(96,165,250,0.4)",
  // A pipeline problem, and skipped.
  infra: "#a3a3a3",
  infraText: "#d4d4d4",
  infraSoft: "rgba(163,163,163,0.13)",
  infraLine: "rgba(163,163,163,0.45)",
  // What dims the screen behind a sheet.
  shade: "rgba(0,0,0,0.6)",
};

export type Colors = typeof dark;

// The light colours: the same look the other way round.
const light: Colors = {
  bg: "#fafafa",
  surface: "#ffffff",
  surface2: "#f5f5f5",
  surface3: "#ebebeb",
  inset: "#f7f7f7",
  field: "#ffffff",
  line: "#e5e5e5",
  lineStrong: "#c4c4c4",
  ink: "#0a0a0a",
  ink2: "#404040",
  ink3: "#5c5c5c",
  accent: "#0a0a0a",
  accentPressed: "#262626",
  accentInk: "#ffffff",
  accentSoft: "rgba(0,0,0,0.06)",
  accentLine: "rgba(0,0,0,0.35)",
  logo: "#8a43e8",
  cyan: "#0891b2",
  ok: "#059669",
  okText: "#047857",
  okSoft: "rgba(5,150,105,0.11)",
  okLine: "rgba(5,150,105,0.4)",
  bad: "#dc2626",
  badText: "#b91c1c",
  badSoft: "rgba(220,38,38,0.09)",
  badLine: "rgba(220,38,38,0.4)",
  warn: "#b45309",
  warnText: "#92400e",
  warnSoft: "rgba(180,83,9,0.1)",
  warnLine: "rgba(180,83,9,0.38)",
  info: "#2563eb",
  infoText: "#1d4ed8",
  infoSoft: "rgba(37,99,235,0.1)",
  infoLine: "rgba(37,99,235,0.38)",
  infra: "#737373",
  infraText: "#404040",
  infraSoft: "rgba(115,115,115,0.12)",
  infraLine: "rgba(115,115,115,0.4)",
  shade: "rgba(0,0,0,0.45)",
};

// Whether the dark colours show now: the choice in Settings, or the phone's own
// setting when the choice is System.
export function useIsDark(): boolean {
  const phone = useColorScheme();
  const choice = useRunner((state) => state.theme);
  return choice === "system" ? phone !== "light" : choice === "dark";
}

// The colours every screen and part draws with.
export function useColors(): Colors {
  return useIsDark() ? dark : light;
}

// Inter for text, Space Grotesk for headings and big numbers, JetBrains Mono
// for logs and file names. They are built into the app (expo-font in
// app.json); on Android each one is named after its file.
export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  display: "SpaceGrotesk_700Bold",
  displaySemi: "SpaceGrotesk_600SemiBold",
  mono: "JetBrainsMono_400Regular",
  monoMedium: "JetBrainsMono_500Medium",
};

// What a colour says: passed, failed, cancelled or flaky, running, a pipeline
// problem. "plain" is ordinary text, for an icon that says nothing of the kind.
export type Tone = "ok" | "bad" | "warn" | "info" | "infra" | "cyan" | "plain";

// The colour of a tone.
export function toneColor(colors: Colors, tone: Tone): string {
  return tone === "plain" ? colors.ink2 : colors[tone];
}

// The widest the content gets: on a tablet or a phone held sideways it stays
// a comfortable column in the middle.
export const MAX_WIDTH = 600;
