// The app's look: the same colours and fonts the website uses
// (web/src/app.css), so the phone and the website look like one bank. The
// fonts are built into the app (expo-font in app.json); on Android each one
// is named after its file.
export const colors = {
  // Backgrounds, from the page down to a text box.
  bg: "#06080f",
  surface: "#0e1322",
  surfaceSolid: "#121a2c",
  input: "#0a0f1c",
  line: "rgba(255,255,255,0.07)",
  lineStrong: "rgba(255,255,255,0.12)",
  lineSolid: "#26324d",
  // Text, from the strongest to the quietest.
  text: "#eef1f8",
  text2: "#b4bdd0",
  text3: "#8f9ab2",
  // The brand: the violet button, its tint, and the cyan of the logo.
  violet: "#7c3aed",
  violetSoft: "#a78bfa",
  violetTint: "rgba(124,58,237,0.18)",
  cyan: "#22d3ee",
  // Money in, money out or a refusal.
  up: "#34d399",
  down: "#fb7185",
};

// Inter for text, Space Grotesk for headings and big numbers.
export const fonts = {
  regular: "Inter_400Regular",
  medium: "Inter_500Medium",
  semibold: "Inter_600SemiBold",
  bold: "Inter_700Bold",
  display: "SpaceGrotesk_700Bold",
  displaySemi: "SpaceGrotesk_600SemiBold",
};

// The widest the content gets: on a tablet or a phone held sideways it stays
// a comfortable column in the middle.
export const MAX_WIDTH = 560;
