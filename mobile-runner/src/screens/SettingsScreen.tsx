// Settings, in sections: the account, Users (administrators only), the app's
// own choices, and signing out.

import { useState } from "react";
import { StyleSheet, View } from "react-native";
import {
  Button,
  Facts,
  Heading,
  Lede,
  Page,
  Row,
  Rows,
  Screen,
  Segments,
  Tag,
  useNav,
} from "../components/ui";
import { Sheet } from "../components/sheets";
import { setTheme, signOut, useRunner, type ThemeChoice } from "../store";

export function SettingsScreen() {
  const nav = useNav();
  const session = useRunner((state) => state.session);
  const theme = useRunner((state) => state.theme);
  const dispatch = useRunner((state) => state.dashboard?.dispatch);
  const [where, setWhere] = useState(false);
  const [leaving, setLeaving] = useState(false);
  if (!session) return null;
  const admin = session.role === "admin";
  return (
    <Screen title="Settings" testID="panel-settings" logo>
      <Page testID="settings-page">
        <Heading title="Account" />
        <Rows>
          <Row
            testID="session-username"
            icon="person"
            title={session.username ?? ""}
            sub={`Signed in for up to ${session.sessionHours} hours`}
            right={
              <Tag
                text={admin ? "Administrator" : "User"}
                testID="session-role"
              />
            }
          />
        </Rows>

        {admin ? (
          <>
            <Heading title="Administration" />
            <Rows>
              <Row
                testID="settings-users"
                icon="users"
                title="Users"
                sub="Who can sign in, and what they can do"
                end="right"
                onPress={() => nav.navigate("Users")}
              />
            </Rows>
          </>
        ) : null}

        <Heading title="App" />
        <Rows>
          <Row
            icon="theme"
            title="Theme"
            right={
              <Segments<ThemeChoice>
                testID="theme"
                small
                value={theme}
                onChange={setTheme}
                options={[
                  { value: "system", label: "System" },
                  { value: "light", label: "Light" },
                  { value: "dark", label: "Dark" },
                ]}
              />
            }
          />
          <Row
            testID="runs-go-to"
            icon="branch"
            title="Runs go to"
            sub="Repository, branch and workflow"
            end="right"
            onPress={() => setWhere(true)}
          />
        </Rows>

        <View style={styles.leave}>
          <Button
            testID="signout-button"
            title="Sign out"
            icon="out"
            busy={leaving}
            onPress={() => {
              setLeaving(true);
              void signOut();
            }}
          />
        </View>
      </Page>

      <Sheet
        open={where}
        title="Runs go to"
        onClose={() => setWhere(false)}
        testID="runs-go-to-sheet"
      >
        <Facts
          items={[
            {
              name: "Repository",
              value: dispatch?.repo ?? "—",
              mono: true,
              testID: "dispatch-repo",
            },
            {
              name: "Branch",
              value: dispatch?.ref ?? "—",
              mono: true,
              testID: "dispatch-ref",
            },
            {
              name: "Workflow",
              value: dispatch?.workflowFile ?? "—",
              mono: true,
              testID: "dispatch-workflow",
            },
          ]}
        />
        {dispatch?.stub ? (
          <View style={styles.stub}>
            <Lede testID="dispatch-stub">
              Stub: a pretend pipeline, nothing real runs.
            </Lede>
          </View>
        ) : null}
      </Sheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  leave: { marginTop: 28 },
  stub: { marginTop: 10 },
});
