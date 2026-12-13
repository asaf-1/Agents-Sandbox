// Profile: who is signed in, the Alerts switch (Android asks once for the
// notification permission; switching it off again happens in Android's
// settings), how long the sign-in lasts, and Sign out. testIDs as on the
// website's profile page (web/src/pages/ProfilePage.tsx).

// React's state, the phone's parts, Android's permissions, and the icons.
import { useCallback, useState } from "react";
import {
  Linking,
  PermissionsAndroid,
  Platform,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { BellRing, LogOut, Mail, ShieldCheck } from "lucide-react-native";
// The bank's sign-out, the session, the shared parts, the look.
import { signOut } from "../api";
import { useSession } from "../session";
import { Button, Header, Row, Screen, Toggle } from "../components/ui";
import { RunKeyLine } from "../components/RunKeyLine";
import { colors, fonts } from "../theme";

// Android's name for the notification permission (Android 13 and later).
const NOTIFY = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;

export function ProfileScreen() {
  const { account, setAccount } = useSession();
  // Back to the More tab, where Profile is opened from.
  const navigation = useNavigation();
  // Whether alerts may show, what Android last answered, and signing out.
  const [alerts, setAlerts] = useState(false);
  const [answer, setAnswer] = useState<string | null>(null);
  const [leaving, setLeaving] = useState(false);

  // Each time the screen comes into view: what Android allows now.
  useFocusEffect(
    useCallback(() => {
      if (Platform.OS === "android" && NOTIFY) {
        void PermissionsAndroid.check(NOTIFY).then(setAlerts);
      }
    }, []),
  );

  // On: Android asks the person (once; after a "no" it stays no). Off: only
  // Android's own settings can take a permission back, so open them.
  async function switchAlerts(next: boolean) {
    if (!next) {
      setAnswer("Turn alerts off in Android's settings, under Notifications.");
      await Linking.openSettings();
      return;
    }
    const result = await PermissionsAndroid.request(NOTIFY);
    setAlerts(result === PermissionsAndroid.RESULTS.GRANTED);
    setAnswer(
      result === PermissionsAndroid.RESULTS.GRANTED
        ? "Alerts are on for this phone."
        : "Android said no. Allow notifications in Android's settings to turn alerts on.",
    );
  }

  // Sign out at the bank, then back to Sign in either way.
  async function leave() {
    setLeaving(true);
    try {
      await signOut();
    } finally {
      setAccount(null);
    }
  }

  const initials = account.user.fullName
    .split(" ")
    .map((word) => word[0])
    .join("")
    .slice(0, 2);

  return (
    <Screen
      testID="profile-page"
      header={<Header title="Profile" onBack={() => navigation.goBack()} />}
    >
      {/* Who is signed in. */}
      <View style={styles.who}>
        <View style={styles.avatar}>
          <Text style={styles.initials}>{initials}</Text>
        </View>
        <View style={styles.grow}>
          <Text style={styles.name} testID="profile-name">
            {account.user.fullName}
          </Text>
          <Text style={styles.email} testID="profile-email">
            {account.user.email}
          </Text>
        </View>
      </View>

      {/* Alerts on this phone, the email on the account, and the sign-in. */}
      <Row
        icon={BellRing}
        title="Alerts"
        subtitle="Android asks once for permission"
        right={
          <Toggle
            testID="profile-alerts"
            label="Alerts"
            value={alerts}
            onChange={(n) => void switchAlerts(n)}
          />
        }
      />
      {answer ? (
        <Text style={styles.answer} testID="profile-alerts-answer">
          {answer}
        </Text>
      ) : null}
      <Row
        icon={Mail}
        title="Email"
        subtitle={account.user.email}
        wrapSubtitle
      />
      <Row
        icon={ShieldCheck}
        title="Signed in on this phone"
        subtitle="For 8 hours, then sign in again"
        wrapSubtitle
      />

      {/* Sign out. */}
      <Button
        testID="profile-signout"
        title="Sign out"
        kind="danger"
        icon={LogOut}
        busy={leaving}
        onPress={leave}
      />
      <RunKeyLine />
    </Screen>
  );
}

// The avatar and name at the top, and Android's answer.
const styles = StyleSheet.create({
  who: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    marginTop: 6,
    marginBottom: 10,
  },
  avatar: {
    width: 58,
    height: 58,
    borderRadius: 29,
    backgroundColor: colors.violetSoft,
    alignItems: "center",
    justifyContent: "center",
  },
  initials: { color: "#06080f", fontFamily: fonts.bold, fontSize: 20 },
  grow: { flex: 1 },
  name: { color: colors.text, fontFamily: fonts.semibold, fontSize: 18 },
  email: {
    color: colors.text3,
    fontFamily: fonts.regular,
    fontSize: 14,
    marginTop: 2,
  },
  answer: {
    color: colors.text2,
    fontFamily: fonts.regular,
    fontSize: 13,
    marginTop: 8,
  },
});
