// "Update required": shown over everything else when the bank refuses this
// app as too old (426 APP_TOO_OLD, bank/appVersion.js). It says so in the
// words a bank's app uses, shows this app's version and the one the bank
// needs, and Check again asks the bank once more (after an update, or when
// the bank serves this version again). The words were his pick from a
// preview (2026-12-15).

// React's state, the logo picture, and the icon.
import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";
import { CircleArrowUp } from "lucide-react-native";
// The bank's two versions, the shared parts, and the app's look.
import type { AppTooOld } from "../api";
import { Button, Note, Screen, text } from "../components/ui";
import { colors, fonts } from "../theme";

// What the screen needs: the two versions, and what Check again does.
type Props = {
  info: AppTooOld;
  onCheckAgain: () => Promise<void>;
};

export function UpdateScreen({ info, onCheckAgain }: Props) {
  // Whether Check again is asking the bank.
  const [busy, setBusy] = useState(false);

  // Ask the bank once more; the app leaves this screen only if it now serves
  // this version.
  async function checkAgain() {
    setBusy(true);
    try {
      await onCheckAgain();
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen testID="update-page">
      {/* The Agents-Sandbox logo, as on Sign in. */}
      <Image
        source={require("../../assets/agents-sandbox-logo.png")}
        accessibilityLabel="Agents-Sandbox"
        resizeMode="contain"
        style={styles.logo}
      />

      {/* The icon, the heading and what happened. */}
      <View style={styles.badge}>
        <CircleArrowUp color={colors.violetSoft} size={28} />
      </View>
      <Text style={[text.title, styles.center]}>Update required</Text>
      <Text style={[text.lead, styles.center, styles.lead]}>
        This version of Sandbox Bank is no longer supported. Update to the
        latest version to keep using the app.
      </Text>

      {/* This app's version, and the one the bank needs. */}
      <View style={styles.row}>
        <Text style={styles.rowTitle}>Your version</Text>
        <Text testID="update-app-version" style={[styles.value, styles.down]}>
          {info.appVersion}
        </Text>
      </View>
      <View style={styles.row}>
        <Text style={styles.rowTitle}>Required version</Text>
        <Text testID="update-required-version" style={styles.value}>
          {`${info.oldestAppVersion} or later`}
        </Text>
      </View>

      {/* Why, and what Check again does. */}
      <View style={styles.gap}>
        <Note
          lead="Why am I seeing this?"
          lines={[
            "We update the app regularly to keep your account secure.",
            "Your accounts and money are not affected.",
            "Already updated? Tap Check again.",
          ]}
        />
      </View>
      <Button
        testID="update-check-again"
        title="Check again"
        busy={busy}
        onPress={() => void checkAgain()}
      />
    </Screen>
  );
}

// The logo, the icon's square, the centred text and the two version rows.
const styles = StyleSheet.create({
  logo: {
    width: "88%",
    maxWidth: 340,
    aspectRatio: 1184 / 196,
    height: undefined,
    alignSelf: "center",
    marginTop: 36,
    marginBottom: 26,
  },
  badge: {
    width: 56,
    height: 56,
    borderRadius: 16,
    backgroundColor: colors.surfaceSolid,
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 14,
  },
  center: { textAlign: "center" },
  lead: { marginTop: 8, marginBottom: 10 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 56,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  rowTitle: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  value: {
    color: colors.text,
    fontFamily: fonts.semibold,
    fontSize: 15,
    fontVariant: ["tabular-nums"],
  },
  down: { color: colors.down },
  gap: { marginTop: 12 },
});
