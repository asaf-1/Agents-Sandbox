// The sign-in screen: the Agents-Sandbox logo, email, password, Sign in, the
// bank's message when it refuses, and the way to Create an account. Each part
// carries a testID with the name the website's sign-in page uses
// (web/src/pages/LoginPage.tsx), so Appium finds it by id.

// React's state, the logo picture, and navigation to Create an account.
import { useState } from "react";
import { Image, StyleSheet, Text } from "react-native";
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { Lock, UserPlus } from "lucide-react-native";
// The bank's sign-in call, the shared parts, and the app's look.
import { BankError, signIn, type BankAccount } from "../api";
import { Button, ErrorText, Field, Screen, text } from "../components/ui";
import { RunKeyLine } from "../components/RunKeyLine";
import type { AuthStack } from "../navigation";

// What the screen needs from the app: what to do once signed in, and why the
// bank can't be reached, when it can't.
type Props = {
  onSignedIn: (account: BankAccount) => void;
  problem: string | null;
};

export function LoginScreen({ onSignedIn, problem }: Props) {
  // Where Create an account goes.
  const navigation = useNavigation<NativeStackNavigationProp<AuthStack>>();
  // What the person typed, whether a sign-in is on its way, and the error.
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sign in: the bank's answer opens the app, a refusal shows its message.
  async function submit() {
    setBusy(true);
    setError(null);
    try {
      onSignedIn(await signIn(email.trim(), password));
    } catch (caught) {
      setError(
        caught instanceof BankError ? caught.message : "Sign-in failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen testID="login-page">
      {/* The Agents-Sandbox logo, in the middle. */}
      <Image
        source={require("../../assets/agents-sandbox-logo.png")}
        accessibilityLabel="Agents-Sandbox"
        resizeMode="contain"
        style={styles.logo}
      />

      {/* The heading and one line on what this is. */}
      <Text style={text.title}>Sign in</Text>
      <Text style={text.lead}>Welcome back to Sandbox Bank.</Text>

      {/* Email: no capitals, no auto-correct, the email keyboard. */}
      <Field
        testID="login-email"
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        placeholder="you@example.com"
      />

      {/* Password: hidden as it is typed; Enter signs in. */}
      <Field
        testID="login-password"
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="Your password"
        onSubmitEditing={submit}
      />

      {/* Sign in, then the way to a new account. */}
      <Button
        testID="login-submit"
        title="Sign in"
        icon={Lock}
        busy={busy}
        onPress={submit}
      />
      <ErrorText testID="login-error" message={error} />
      <Button
        testID="login-signup-link"
        title="Create an account"
        kind="ghost"
        icon={UserPlus}
        onPress={() => navigation.navigate("SignUp")}
      />

      {/* The bank can't be reached: say so plainly. */}
      <ErrorText testID="app-problem" message={problem} />
      <RunKeyLine />
    </Screen>
  );
}

// The logo: most of the width, never too big on a tablet.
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
});
