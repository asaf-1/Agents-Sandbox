// Run options: where the site runs, in which browser, and how the tests are
// shared out. Kept on the phone, and used by every run started from it.

import { StyleSheet, Text, View } from "react-native";
import type { Option } from "../catalog";
import { Button, Field, Lede, Page, Screen } from "../components/ui";
import { Select } from "../components/sheets";
import { useStyles } from "../components/styles";
import { resetOptions, say, setOptions, useRunner } from "../store";

// The same choices as the runner's page.
const list = (...values: string[]): Option[] =>
  values.map((value) => ({ value, label: value || "Auto" }));
const BROWSERS: Option[] = [
  { value: "chromium", label: "Chromium" },
  { value: "firefox", label: "Firefox" },
  { value: "webkit", label: "WebKit" },
];

// A dropdown with its name over it, and a hint under it.
function Choice({
  testID,
  label,
  hint,
  options,
  value,
  onChange,
}: {
  testID: string;
  label: string;
  hint?: string;
  options: Option[];
  value: string;
  onChange: (value: string) => void;
}) {
  const { styles: shared } = useStyles();
  return (
    <View style={styles.grow}>
      <Text style={shared.label}>{label}</Text>
      <Select
        testID={testID}
        title={label}
        groups={[{ options }]}
        value={value}
        onChange={onChange}
        marked={false}
      />
      {hint ? <Text style={shared.hint}>{hint}</Text> : null}
    </View>
  );
}

export function OptionsScreen() {
  const options = useRunner((state) => state.options);
  const environments = useRunner((state) => state.environments);
  const environment = environments.find(
    (one) => one.name === options.environment,
  );
  return (
    <Screen title="Run options" testID="panel-options">
      <Page lift testID="options-page">
        <Lede>These apply to every run you start from this phone.</Lede>
        <View style={styles.part}>
          <Choice
            testID="option-environment"
            label="Environment"
            hint={environment?.description}
            options={environments.map((one) => ({
              value: one.name,
              label: one.label || one.name,
            }))}
            value={options.environment}
            onChange={(next) => setOptions({ environment: next })}
          />
        </View>
        <View style={styles.part}>
          <Field
            testID="option-target-url"
            label="Target URL"
            placeholder="https://…"
            hint="Blank lets the pipeline build and serve the site itself."
            keyboardType="url"
            value={options.targetUrl}
            onChangeText={(next) => setOptions({ targetUrl: next.trim() })}
          />
        </View>
        <Choice
          testID="option-browser"
          label="Browser"
          options={BROWSERS}
          value={options.browser}
          onChange={(next) => setOptions({ browser: next })}
        />
        <View style={[styles.part, styles.three]}>
          <Choice
            testID="option-shards"
            label="Shards"
            options={list("", "1", "2", "4", "8")}
            value={options.shards}
            onChange={(next) => setOptions({ shards: next })}
          />
          <Choice
            testID="option-retries"
            label="Retries"
            options={list("0", "1", "2", "3")}
            value={options.retries}
            onChange={(next) => setOptions({ retries: next })}
          />
          <Choice
            testID="option-workers"
            label="Workers"
            options={list("1", "2", "4", "8")}
            value={options.workers}
            onChange={(next) => setOptions({ workers: next })}
          />
        </View>
        <View style={styles.note}>
          <Lede>
            Auto splits the run across as many machines as the flow allows.
            Retries hide flaky failures, so leave them at 0 when hunting one.
          </Lede>
        </View>
        <Button
          testID="options-reset"
          title="Reset"
          onPress={() => {
            resetOptions();
            say("Options are back to the start");
          }}
        />
      </Page>
    </Screen>
  );
}

const styles = StyleSheet.create({
  grow: { flex: 1, minWidth: 0 },
  part: { marginTop: 18 },
  three: { flexDirection: "row", gap: 8 },
  note: { marginTop: 10, marginBottom: 20 },
});
