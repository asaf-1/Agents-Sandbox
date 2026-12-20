// "Update required": shown instead of everything else when the runner refuses
// this app as too old (426 APP_TOO_OLD, test-runner/src/app-version.js). The
// same words as the bank app's: this app's version, the one the runner needs,
// and Check again, which asks the runner once more (after an update, or when
// the runner serves this version again).

import { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import type { AppTooOld } from "../api";
import { checkAgain } from "../store";
import { Icon, Logo } from "../icons";
import { fonts, MAX_WIDTH, useColors } from "../theme";
import { Button, Lede, Rows } from "../components/ui";

// Why it shows, and what helps.
const WHY = [
  "We update the app regularly to keep it working with the test runner.",
  "Your account and your runs are not affected.",
  "Already updated? Tap Check again.",
];

export function UpdateScreen({ versions }: { versions: AppTooOld }) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  // Whether Check again is asking the runner.
  const [busy, setBusy] = useState(false);

  // Ask once more; the app leaves this screen when the runner serves it.
  const again = async () => {
    setBusy(true);
    await checkAgain();
    setBusy(false);
  };

  // One line: a name, and a version.
  const line = (name: string, version: string, testID: string, ink: string) => (
    <View style={[styles.row, { borderBottomColor: colors.line }]}>
      <Text style={[styles.rowName, { color: colors.ink }]}>{name}</Text>
      <Text testID={testID} style={[styles.rowValue, { color: ink }]}>
        {version}
      </Text>
    </View>
  );

  return (
    <ScrollView
      testID="update-screen"
      style={{ backgroundColor: colors.bg }}
      contentContainerStyle={[
        styles.content,
        { paddingTop: insets.top + 22, paddingBottom: insets.bottom + 28 },
      ]}
    >
      <View style={styles.brand}>
        <Logo color={colors.logo} width={44} />
        <Text style={[styles.name, { color: colors.ink }]}>Test Runner</Text>
      </View>

      {/* The icon, what happened, and what to do. */}
      <View
        style={[
          styles.badge,
          { backgroundColor: colors.surface2, borderColor: colors.lineStrong },
        ]}
      >
        <Icon name="update" size={30} color={colors.logo} />
      </View>
      <Text
        style={[styles.title, { color: colors.ink }]}
        accessibilityRole="header"
      >
        Update required
      </Text>
      <Lede>
        This version of Test Runner is no longer supported. Update to the latest
        version to keep using the app.
      </Lede>

      {/* This app's version, and the one the runner needs. */}
      <View style={styles.versions}>
        <Rows>
          {line(
            "Your version",
            versions.appVersion,
            "update-app-version",
            colors.badText,
          )}
          {line(
            "Required version",
            `${versions.oldestAppVersion} or later`,
            "update-required-version",
            colors.ink,
          )}
        </Rows>
      </View>

      <Text style={[styles.why, { color: colors.ink }]}>
        Why am I seeing this?
      </Text>
      {WHY.map((sentence) => (
        <View key={sentence} style={styles.reason}>
          <Lede>{sentence}</Lede>
        </View>
      ))}
      <Button
        testID="update-check-again"
        title="Check again"
        kind="main"
        busy={busy}
        onPress={() => void again()}
        style={styles.button}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    flexGrow: 1,
    width: "100%",
    maxWidth: MAX_WIDTH,
    alignSelf: "center",
    paddingHorizontal: 22,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 34,
  },
  name: { fontFamily: fonts.display, fontSize: 19 },
  badge: {
    width: 60,
    height: 60,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 18,
  },
  title: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 35,
    letterSpacing: -0.4,
    marginBottom: 10,
  },
  versions: { marginTop: 22 },
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
    minHeight: 56,
    paddingHorizontal: 4,
    borderBottomWidth: 1,
  },
  rowName: { fontFamily: fonts.semibold, fontSize: 15 },
  rowValue: { fontFamily: fonts.semibold, fontSize: 15 },
  why: {
    fontFamily: fonts.displaySemi,
    fontSize: 18,
    marginTop: 26,
    marginBottom: 8,
  },
  reason: { marginBottom: 6 },
  button: { marginTop: 22 },
});
