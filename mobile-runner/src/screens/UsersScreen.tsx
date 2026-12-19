// Users, for an administrator: the accounts on the runner, and changing one
// (its role, its password, or deleting it) from a sheet.

import { useState } from "react";
import { Text, View } from "react-native";
import type { RunnerUser } from "../api";
import { deleteUser, setPassword, setRole } from "../api";
import {
  Button,
  ErrorText,
  Facts,
  Field,
  Heading,
  Lede,
  Loading,
  Page,
  Row,
  Rows,
  Screen,
  Tag,
} from "../components/ui";
import { Sheet } from "../components/sheets";
import { useLoad } from "../hooks";
import { ago } from "../runs";
import { loadUsers, say, useRunner } from "../store";
import { useColors } from "../theme";

const SIGNUP_WORDS: Record<string, string> = {
  invite: "With an invite code",
  open: "Open to anyone",
  off: "Off",
};

export function UsersScreen() {
  const colors = useColors();
  const data = useRunner((state) => state.users);
  const me = useRunner((state) => state.session?.username);
  const { refreshing, refresh } = useLoad(loadUsers);
  const [chosen, setChosen] = useState("");
  const user = data?.users.find((one) => one.username === chosen);
  return (
    <Screen
      title="Users"
      testID="panel-users"
      onRefresh={refresh}
      refreshing={refreshing}
    >
      <Page
        lift
        testID="users-page"
        refreshing={refreshing}
        onRefresh={refresh}
      >
        {!data ? (
          <Loading />
        ) : (
          <>
            <View style={{ marginBottom: 12 }}>
              <Lede>
                Accounts that can sign in to this runner. Tap one to change it.
              </Lede>
            </View>
            <Rows>
              {data.users.map((one) => (
                <Row
                  key={one.username}
                  testID={`user-${one.username}`}
                  icon="person"
                  title={`${one.username}${one.username === me ? " (you)" : ""}`}
                  sub={
                    <>
                      <Text style={one.online && { color: colors.ok }}>
                        {one.online ? "Online" : "Offline"}
                      </Text>
                      {` · created ${ago(one.createdAt)}`}
                    </>
                  }
                  right={
                    <Tag
                      testID={`user-${one.username}-role`}
                      text={one.role === "admin" ? "Administrator" : "User"}
                    />
                  }
                  end="right"
                  onPress={() => setChosen(one.username)}
                />
              ))}
            </Rows>
            <Heading title="Sign-up policy" />
            <Lede>Set by the server's environment, not from this app.</Lede>
            <Facts
              items={[
                {
                  name: "Sign-up",
                  value: SIGNUP_WORDS[data.signupMode] ?? data.signupMode,
                  testID: "users-signup-mode",
                },
                {
                  name: "Invite code",
                  value: data.inviteCodeSet ? "Set" : "Not set",
                  testID: "users-invite-code",
                },
              ]}
            />
          </>
        )}
      </Page>
      {user ? (
        <UserSheet
          key={user.username}
          user={user}
          mine={user.username === me}
          lastAdmin={
            user.role === "admin" &&
            data!.users.filter((one) => one.role === "admin").length <= 1
          }
          onClose={() => setChosen("")}
        />
      ) : null}
    </Screen>
  );
}

// One account: make or unmake an administrator, a new password, or delete it.
// What can't be done is greyed, with the reason.
function UserSheet({
  user,
  mine,
  lastAdmin,
  onClose,
}: {
  user: RunnerUser;
  mine: boolean;
  lastAdmin: boolean;
  onClose: () => void;
}) {
  const [step, setStep] = useState<"" | "password" | "delete">("");
  const [password, setNewPassword] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const admin = user.role === "admin";
  const why = mine
    ? "This is your own account, so another administrator has to change it."
    : user.envDefined
      ? "This account is set on the server, so it can't be changed from here."
      : lastAdmin
        ? "The last administrator. Make somebody else one first."
        : "";

  // Does it, closes, says so, and reads the list again. A refusal stays here.
  const act = async (call: () => Promise<unknown>, done: string) => {
    setBusy(true);
    setProblem("");
    try {
      await call();
      onClose();
      say(done);
      await loadUsers();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  };
  const back = () => {
    setStep("");
    setProblem("");
  };
  return (
    <Sheet open title={user.username} onClose={onClose} testID="user-sheet">
      <View style={{ marginBottom: 14 }}>
        <Lede>
          {`${admin ? "Administrator" : "User"}, ${user.online ? "online now" : "offline"}.`}
        </Lede>
      </View>
      {step === "password" ? (
        <>
          <Field
            testID="user-new-password"
            label="New password"
            hint="At least 10 characters. Pass it on to them yourself."
            value={password}
            onChangeText={setNewPassword}
            autoFocus
          />
          <ErrorText testID="user-error" text={problem} />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button
              testID="user-password-cancel"
              title="Cancel"
              onPress={back}
              style={{ flex: 1 }}
            />
            <Button
              testID="user-password-save"
              title="Save password"
              kind="main"
              busy={busy}
              onPress={() =>
                void act(
                  () => setPassword(user.username, password),
                  `Password changed for ${user.username}`,
                )
              }
              style={{ flex: 1 }}
            />
          </View>
        </>
      ) : step === "delete" ? (
        <>
          <View style={{ marginBottom: 16 }}>
            <Lede>
              {`Delete ${user.username}? They are signed out and can no longer sign in.`}
            </Lede>
          </View>
          <ErrorText testID="user-error" text={problem} />
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Button
              testID="user-delete-cancel"
              title="Keep"
              onPress={back}
              style={{ flex: 1 }}
            />
            <Button
              testID="user-delete-confirm"
              title="Delete"
              kind="danger"
              busy={busy}
              onPress={() =>
                void act(
                  () => deleteUser(user.username),
                  `${user.username} has been deleted`,
                )
              }
              style={{ flex: 1 }}
            />
          </View>
        </>
      ) : (
        <View style={{ gap: 10 }}>
          <Button
            testID="user-role"
            title={admin ? "Make a plain user" : "Make administrator"}
            disabled={!!why}
            busy={busy}
            onPress={() =>
              void act(
                () => setRole(user.username, admin ? "user" : "admin"),
                `${user.username} is now ${admin ? "a plain user" : "an administrator"}`,
              )
            }
          />
          <Button
            testID="user-password"
            title="Reset password"
            icon="key"
            disabled={user.envDefined}
            onPress={() => setStep("password")}
          />
          <Button
            testID="user-delete"
            title="Delete"
            kind="danger"
            icon="trash"
            disabled={!!why}
            onPress={() => setStep("delete")}
          />
          <ErrorText testID="user-error" text={problem} />
          {why ? <Lede testID="user-locked">{why}</Lede> : null}
        </View>
      )}
    </Sheet>
  );
}
