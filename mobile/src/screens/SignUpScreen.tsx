// Create an account: full name, email, password, the terms, and the bank's
// message when it refuses (testIDs as on the website's sign-up page,
// web/src/pages/SignUpPage.tsx). A new account opens with money of its own.

// React's state and navigation back to Sign in.
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { UserPlus } from "lucide-react-native";
// The bank's sign-up call, the shared parts, and the app's look.
import { BankError, signUp, type BankAccount } from "../api";
import {
  Button,
  ErrorText,
  Field,
  Header,
  Screen,
  Toggle,
} from "../components/ui";
import { colors, fonts } from "../theme";

// What to do once the new customer is signed in.
type Props = { onSignedIn: (account: BankAccount) => void };

export function SignUpScreen({ onSignedIn }: Props) {
  const navigation = useNavigation();
  // What the person typed and chose, the request on its way, and the error.
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [accept, setAccept] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Ask the bank for the account; it signs the new customer in.
  async function submit() {
    setBusy(true);
    setError(null);
    try {
      onSignedIn(
        await signUp({
          fullName: fullName.trim(),
          email: email.trim(),
          password,
          acceptTerms: accept,
        }),
      );
    } catch (caught) {
      setError(
        caught instanceof BankError ? caught.message : "Sign-up failed.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      testID="signup-page"
      header={
        <Header title="Create an account" onBack={() => navigation.goBack()} />
      }
    >
      {/* Who they are, how they sign in. */}
      <Field
        testID="signup-name"
        label="Full name"
        value={fullName}
        onChangeText={setFullName}
        autoCapitalize="words"
        placeholder="Your name"
      />
      <Field
        testID="signup-email"
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        placeholder="you@example.com"
      />
      <Field
        testID="signup-password"
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="8 characters or more"
      />

      {/* The terms: the bank refuses without them, and says so. */}
      <Pressable
        onPress={() => setAccept(!accept)}
        accessibilityRole="button"
        accessibilityLabel="I accept the terms"
        style={styles.terms}
      >
        <Text style={styles.termsText}>I accept the terms</Text>
        <Toggle
          testID="signup-accept"
          label="I accept the terms"
          value={accept}
          onChange={setAccept}
        />
      </Pressable>

      {/* Create it, or the bank's reason why not. */}
      <Button
        testID="signup-submit"
        title="Create account"
        icon={UserPlus}
        busy={busy}
        onPress={submit}
      />
      <ErrorText testID="signup-error" message={error} />
      <View style={styles.space} />
    </Screen>
  );
}

// The terms line, and room at the bottom.
const styles = StyleSheet.create({
  terms: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: 56,
    marginTop: 14,
  },
  termsText: { color: colors.text, fontFamily: fonts.medium, fontSize: 15 },
  space: { height: 12 },
});
