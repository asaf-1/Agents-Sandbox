// Before signing in: Sign in, and Create account (with the invite code when the
// runner asks for one). The runner's own words say what is wrong.

import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  StyleSheet,
  Text,
  View,
  type TextInputInstance,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Logo } from "../icons";
import { signIn, signUp } from "../api";
import { loadSession, useRunner } from "../store";
import { fonts, MAX_WIDTH, useColors } from "../theme";
import { Button, ErrorText, Field, Lede, Segments } from "../components/ui";
import { KeyboardScroll } from "../components/keyboard";

type Tab = "signin" | "signup";

export function AuthScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  // How new accounts are made, and why this screen is showing (a session that
  // ended, a runner that can't be reached).
  const signup = useRunner((state) => state.signup);
  const reason = useRunner((state) => state.problem);
  const [tab, setTab] = useState<Tab>("signin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [invite, setInvite] = useState("");
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  // The next boxes, for the keyboard's Next key.
  const passwordBox = useRef<TextInputInstance>(null);
  const inviteBox = useRef<TextInputInstance>(null);

  const creating = tab === "signup";
  const needsInvite = creating && signup.signupMode === "invite";

  // Send it, then load everything for the person now signed in.
  const submit = async () => {
    if (!username.trim() || !password) {
      setProblem(
        creating
          ? "Choose a username and a password."
          : "Enter your username and password.",
      );
      return;
    }
    setBusy(true);
    setProblem("");
    try {
      if (creating) await signUp(username.trim(), password, invite.trim());
      else await signIn(username.trim(), password);
      await loadSession();
    } catch (error) {
      setProblem(error instanceof Error ? error.message : String(error));
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: colors.bg }]}
      behavior="padding"
    >
      <KeyboardScroll
        testID="auth-screen"
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + 22, paddingBottom: insets.bottom + 28 },
        ]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.brand}>
          <Logo color={colors.logo} width={44} />
          <Text style={[styles.name, { color: colors.ink }]}>Test Runner</Text>
        </View>
        <Text
          style={[styles.title, { color: colors.ink }]}
          accessibilityRole="header"
        >
          Run the tests, without GitHub
        </Text>
        <Lede>
          Sign in, pick what to run, and the pipeline does the rest. No GitHub
          account needed.
        </Lede>
        <View style={styles.tabs}>
          <Segments<Tab>
            testID="auth-tab"
            value={tab}
            onChange={(next) => {
              setTab(next);
              setProblem("");
            }}
            options={[
              { value: "signin", label: "Sign in" },
              { value: "signup", label: "Create account" },
            ]}
          />
        </View>

        {creating && !signup.signupAvailable ? (
          // The runner takes no new accounts now: its own reason.
          <Lede testID="signup-closed">
            {signup.signupNote ||
              "New accounts are off on this runner. Ask an administrator for one."}
          </Lede>
        ) : (
          <>
            <Field
              testID={`${tab}-username`}
              label="Username"
              hint={
                creating
                  ? "3 to 32 characters: letters, digits, and . _ -"
                  : undefined
              }
              value={username}
              onChangeText={setUsername}
              autoComplete="username"
              maxLength={64}
              returnKeyType="next"
              submitBehavior="submit"
              onSubmitEditing={() => passwordBox.current?.focus()}
            />
            <Field
              ref={passwordBox}
              testID={`${tab}-password`}
              label="Password"
              hint={creating ? "At least 10 characters." : undefined}
              value={password}
              onChangeText={setPassword}
              secret
              autoComplete={creating ? "new-password" : "current-password"}
              maxLength={200}
              returnKeyType={needsInvite ? "next" : "go"}
              submitBehavior={needsInvite ? "submit" : "blurAndSubmit"}
              onSubmitEditing={() =>
                needsInvite ? inviteBox.current?.focus() : void submit()
              }
            />
            {needsInvite ? (
              <Field
                ref={inviteBox}
                testID="signup-invite"
                label="Invite code"
                hint="Ask whoever runs this instance for the code."
                value={invite}
                onChangeText={setInvite}
                returnKeyType="go"
                onSubmitEditing={() => void submit()}
              />
            ) : null}
            <ErrorText testID={`${tab}-error`} text={problem || reason} />
            <Button
              testID={`${tab}-submit`}
              title={creating ? "Create account" : "Sign in"}
              kind="main"
              busy={busy}
              onPress={() => void submit()}
            />
          </>
        )}
      </KeyboardScroll>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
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
  title: {
    fontFamily: fonts.display,
    fontSize: 30,
    lineHeight: 35,
    letterSpacing: -0.4,
    marginBottom: 10,
  },
  tabs: { marginTop: 24, marginBottom: 22 },
});
