// "Test run: <run key>", shown only when a test opened the app with its link,
// so the test can see its link arrived. Visitors never have a run key.

// React's state and effects, and the text part.
import { useEffect, useState } from "react";
import { StyleSheet, Text } from "react-native";
// The run key, and the app's colours.
import { currentRunKey, onRunKey } from "../api";
import { colors, fonts } from "../theme";

export function RunKeyLine() {
  // The run key now, and whenever a new link brings another.
  const [runKey, setRunKey] = useState(currentRunKey());
  useEffect(() => onRunKey(setRunKey), []);

  if (!runKey) return null;
  return (
    <Text style={styles.line} testID="app-run-key">
      Test run: {runKey}
    </Text>
  );
}

// Small and quiet, under the screen's content.
const styles = StyleSheet.create({
  line: {
    color: colors.text3,
    fontFamily: fonts.regular,
    fontSize: 11,
    textAlign: "center",
    marginTop: 24,
  },
});
