// The customer's own pages: Edit profile (name, phone, address, country),
// Settings (currency, number style, emails; saving them changes every amount
// in the app at once), Devices (where they are signed in, signing one or all
// the others out) and Practice progress (the planted bugs they marked
// found). testIDs as on the website's pages (web/src/pages/EditProfilePage.tsx,
// SettingsPage.tsx, DevicesPage.tsx, PracticeProgressPage.tsx).

// React's state, the phone's parts, navigation, and the icons.
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { Bug, Globe, LogOut, Save, Smartphone } from "lucide-react-native";
// The bank's calls, the session, the loader, money, the shared parts, the look.
import { BankError, getPractice, type BankSettings } from "../api";
import {
  CURRENCIES,
  LOCALES,
  clearProgress,
  endOtherSessions,
  endSession,
  getProgress,
  listSessions,
  markFound,
  unmarkFound,
  updateProfile,
  updateSettings,
} from "../youApi";
import { useSession } from "../session";
import { useLoad } from "../useLoad";
// Whether the keyboard is up: Save then sits right above it.
import { useKeyboardUp } from "../components/keyboard";
import { longDay, money, setMoneyFormat } from "../money";
import {
  Button,
  Choice,
  Empty,
  ErrorText,
  Field,
  Header,
  Loading,
  Note,
  Row,
  Screen,
  Section,
  Segments,
  SmallButton,
  Toggle,
  text,
} from "../components/ui";
import { colors, fonts } from "../theme";

// The countries the profile offers, as the website lists them.
const COUNTRIES = [
  "Australia",
  "Brazil",
  "Canada",
  "France",
  "Germany",
  "India",
  "Israel",
  "Italy",
  "Japan",
  "Mexico",
  "Netherlands",
  "Spain",
  "Sweden",
  "Switzerland",
  "United Kingdom",
  "United States",
];

// --- Edit profile -------------------------------------------------------------------

export function EditProfileScreen() {
  const navigation = useNavigation();
  const { account, setAccount } = useSession();
  const profile = account.profile;
  // What the person typed, the country list's state, and the answer.
  const [fullName, setFullName] = useState(account.user.fullName);
  const [phone, setPhone] = useState(profile?.phone ?? "");
  const [addressLine, setAddressLine] = useState(profile?.addressLine ?? "");
  const [city, setCity] = useState(profile?.city ?? "");
  const [postalCode, setPostalCode] = useState(profile?.postalCode ?? "");
  const [country, setCountry] = useState(profile?.country ?? "");
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Save at the bank; the answer is the customer with the new profile.
  async function save() {
    setBusy(true);
    setProblem(null);
    setSaved(false);
    try {
      const next = await updateProfile({
        fullName: fullName.trim(),
        phone: phone.trim(),
        addressLine: addressLine.trim(),
        city: city.trim(),
        postalCode: postalCode.trim(),
        country,
      });
      setAccount({ ...account, ...next });
      setSaved(true);
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  // Five boxes and Country are taller than the room above the keyboard, so
  // while the keyboard is up, the message and Save sit in the bar right above it.
  const typing = useKeyboardUp();
  const action = (
    <>
      <ErrorText testID="profile-error" message={problem} />
      {saved ? (
        <Text style={styles.ok} testID="profile-saved">
          Saved.
        </Text>
      ) : null}
      <Button
        testID="profile-save"
        title="Save"
        icon={Save}
        busy={busy}
        onPress={save}
      />
    </>
  );

  return (
    <Screen
      testID="edit-profile-page"
      header={
        <Header title="Edit profile" onBack={() => navigation.goBack()} />
      }
      bar={typing ? action : undefined}
    >
      <Field
        testID="profile-full-name"
        label="Full name"
        value={fullName}
        onChangeText={setFullName}
        autoCapitalize="words"
      />
      <Field
        testID="profile-phone"
        label="Phone"
        value={phone}
        onChangeText={setPhone}
        keyboardType="phone-pad"
        placeholder="+1 555 0100"
      />
      <Field
        testID="profile-address"
        label="Address"
        value={addressLine}
        onChangeText={setAddressLine}
        placeholder="12 Market Street"
      />
      <Field
        testID="profile-city"
        label="City"
        value={city}
        onChangeText={setCity}
      />
      <Field
        testID="profile-postal"
        label="Postal code"
        value={postalCode}
        onChangeText={setPostalCode}
        autoCapitalize="characters"
      />

      {/* The country: one line that opens the list. */}
      <Row
        testID="profile-country"
        icon={Globe}
        title="Country"
        subtitle={country || "Choose your country"}
        chevron
        onPress={() => setPicking(!picking)}
      />
      {picking
        ? COUNTRIES.map((c) => (
            <Choice
              key={c}
              testID={`profile-country-${c.replace(/ /g, "-")}`}
              chosen={c === country}
              title={c}
              onPress={() => {
                setCountry(c);
                setPicking(false);
              }}
            />
          ))
        : null}

      {typing ? null : action}
    </Screen>
  );
}

// --- Settings ------------------------------------------------------------------------------

export function SettingsScreen() {
  const navigation = useNavigation();
  const { account, setAccount } = useSession();
  const current: BankSettings = account.settings ?? {
    currency: "USD",
    locale: "en-US",
    emailAlerts: true,
    statementEmails: false,
  };
  // The choices, and the answer.
  const [currency, setCurrency] = useState(current.currency);
  const [locale, setLocale] = useState(current.locale);
  const [emailAlerts, setEmailAlerts] = useState(current.emailAlerts);
  const [statementEmails, setStatementEmails] = useState(
    current.statementEmails,
  );
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // An example amount in the chosen currency and style, before saving.
  const example = new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
  }).format(1234.5);

  // Save at the bank, then use the new currency and style everywhere at once.
  async function save() {
    setBusy(true);
    setProblem(null);
    setSaved(false);
    try {
      const next = await updateSettings({
        currency,
        locale,
        emailAlerts,
        statementEmails,
      });
      setMoneyFormat(next.settings);
      setAccount({ ...account, ...next });
      setSaved(true);
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      testID="settings-page"
      header={<Header title="Settings" onBack={() => navigation.goBack()} />}
    >
      <Note
        lead="Every amount in the app follows these."
        lines={["The bank keeps one balance; only how it is shown changes."]}
      />

      <Section>Currency</Section>
      <Segments
        testID="settings-currency"
        value={currency}
        onChange={setCurrency}
        options={CURRENCIES.map((c) => ({ value: c, label: c }))}
      />

      <Section>Number style</Section>
      {LOCALES.map((l) => (
        <Choice
          key={l.value}
          testID={`settings-locale-${l.value}`}
          chosen={l.value === locale}
          title={l.label}
          onPress={() => setLocale(l.value)}
        />
      ))}
      <Text style={[text.small, styles.example]} testID="settings-example">
        Shown like this: {example}
      </Text>

      <Section>Emails</Section>
      <Row
        title="Alerts by email"
        subtitle="Money in, large payments"
        right={
          <Toggle
            testID="settings-email-alerts"
            label="Alerts by email"
            value={emailAlerts}
            onChange={setEmailAlerts}
          />
        }
      />
      <Row
        title="Monthly statements by email"
        right={
          <Toggle
            testID="settings-statements"
            label="Monthly statements by email"
            value={statementEmails}
            onChange={setStatementEmails}
          />
        }
      />

      <ErrorText testID="settings-error" message={problem} />
      {saved ? (
        <Text style={styles.ok} testID="settings-saved">
          Saved. Amounts now show like {money(123450)}.
        </Text>
      ) : null}
      <Button
        testID="settings-save"
        title="Save"
        icon={Save}
        busy={busy}
        onPress={save}
      />
    </Screen>
  );
}

// --- Devices ----------------------------------------------------------------------------------

export function DevicesScreen() {
  const navigation = useNavigation();
  const { setAccount } = useSession();
  const { data, error, refreshing, pull, reload } = useLoad(listSessions);
  const [problem, setProblem] = useState<string | null>(null);
  const [answer, setAnswer] = useState<string | null>(null);

  // Sign one place out; signing out this phone goes back to Sign in.
  async function end(id: string) {
    setProblem(null);
    try {
      const { current } = await endSession(id);
      if (current) {
        setAccount(null);
        return;
      }
      await reload();
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    }
  }

  // Sign every other place out.
  async function endOthers() {
    setProblem(null);
    try {
      const { ended } = await endOtherSessions();
      setAnswer(
        `Signed out ${ended} other ${ended === 1 ? "place" : "places"}.`,
      );
      await reload();
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    }
  }

  return (
    <Screen
      testID="devices-page"
      header={<Header title="Devices" onBack={() => navigation.goBack()} />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="devices-error" message={error ?? problem} />
      {!data ? (
        <Loading testID="devices-loading" />
      ) : (
        <>
          {data.sessions.map((s) => (
            <Row
              key={s.id}
              testID={`session-${s.id}`}
              icon={Smartphone}
              title={s.current ? `${s.device} (this phone)` : s.device}
              subtitle={`Signed in ${longDay(s.createdAt)} · last seen ${longDay(s.lastSeenAt)}`}
              wrapSubtitle
              right={
                <SmallButton
                  testID={`session-end-${s.id}`}
                  title="Sign out"
                  danger={s.current}
                  onPress={() => void end(s.id)}
                />
              }
            />
          ))}
          {answer ? (
            <Text style={styles.ok} testID="devices-ended">
              {answer}
            </Text>
          ) : null}
          <Button
            testID="devices-end-others"
            title="Sign out everywhere else"
            kind="ghost"
            icon={LogOut}
            disabled={data.sessions.length <= 1}
            onPress={endOthers}
          />
        </>
      )}
    </Screen>
  );
}

// --- Practice progress ----------------------------------------------------------------------

export function ProgressScreen() {
  const navigation = useNavigation();
  const { data, setData, error, refreshing, pull } = useLoad(async () => {
    const [progress, practice] = await Promise.all([
      getProgress(),
      getPractice(),
    ]);
    return { progress, bugs: practice.bugs };
  });
  const [tab, setTab] = useState<"todo" | "found" | "all">("todo");
  const [problem, setProblem] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);

  // Mark or unmark one; the answer is the new progress.
  async function toggle(flag: string, found: boolean) {
    if (!data) return;
    setProblem(null);
    try {
      const progress = found ? await unmarkFound(flag) : await markFound(flag);
      setData({ ...data, progress });
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    }
  }

  // Start over: every mark off.
  async function startOver() {
    if (!data) return;
    try {
      setData({ ...data, progress: await clearProgress() });
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    }
  }

  const found = new Set(data?.progress.found.map((f) => f.flag) ?? []);
  const list = (data?.bugs ?? []).filter((b) =>
    tab === "all"
      ? true
      : tab === "found"
        ? found.has(b.flag)
        : !found.has(b.flag),
  );

  return (
    <Screen
      testID="progress-page"
      header={
        <Header title="Practice progress" onBack={() => navigation.goBack()} />
      }
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="progress-error" message={error ?? problem} />
      {!data ? (
        <Loading testID="progress-loading" />
      ) : (
        <>
          {!data.progress.saved ? (
            <Note
              lead="Not kept on a demo account."
              lines={[
                "Demo accounts are shared, so their marks aren't saved.",
                "Create an account to keep yours.",
              ]}
            />
          ) : null}
          {/* A dot per bug, and how many are found. */}
          <View style={styles.dots}>
            {data.bugs.map((b) => (
              <View
                key={b.flag}
                style={[styles.dot, found.has(b.flag) && styles.dotOn]}
              />
            ))}
          </View>
          <Text style={text.small} testID="progress-count">
            {found.size} of {data.progress.total} found
          </Text>
          <Segments
            testID="progress-tab"
            value={tab}
            onChange={setTab}
            options={[
              { value: "todo", label: "To find" },
              { value: "found", label: "Found" },
              { value: "all", label: "All" },
            ]}
          />
          {list.length === 0 ? (
            <Empty
              testID="progress-empty"
              icon={Bug}
              title={tab === "found" ? "Nothing found yet" : "All found"}
              text={
                tab === "found"
                  ? "Mark a bug found when you spot it."
                  : "Every planted bug is marked found."
              }
            />
          ) : (
            list.map((b) => {
              const isFound = found.has(b.flag);
              return (
                <View key={b.flag}>
                  <Pressable
                    testID={`progress-row-${b.flag}`}
                    accessibilityRole="button"
                    accessibilityLabel={`${b.title}. Show the hint`}
                    onPress={() => setOpen(open === b.flag ? null : b.flag)}
                    style={styles.row}
                  >
                    <Pressable
                      testID={`progress-mark-${b.flag}`}
                      accessibilityRole="checkbox"
                      accessibilityLabel={`Found: ${b.title}`}
                      accessibilityState={{ checked: isFound }}
                      hitSlop={10}
                      onPress={() => void toggle(b.flag, isFound)}
                      style={[styles.tick, isFound && styles.tickOn]}
                    >
                      {isFound ? <Text style={styles.tickMark}>✓</Text> : null}
                    </Pressable>
                    <Text style={styles.title}>{b.title}</Text>
                  </Pressable>
                  {open === b.flag ? (
                    <Text
                      style={styles.hint}
                      testID={`progress-hint-${b.flag}`}
                    >
                      {b.hint}
                    </Text>
                  ) : null}
                </View>
              );
            })
          )}
          <Button
            testID="progress-start-over"
            title="Start over"
            kind="ghost"
            disabled={found.size === 0}
            onPress={startOver}
          />
        </>
      )}
    </Screen>
  );
}

// Good news, the example amount, the dots and the checklist lines.
const styles = StyleSheet.create({
  ok: {
    color: colors.up,
    fontFamily: fonts.medium,
    fontSize: 14,
    marginTop: 12,
  },
  example: { marginTop: 10 },
  dots: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 5,
    marginTop: 14,
    marginBottom: 6,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.lineSolid,
  },
  dotOn: { backgroundColor: colors.up },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    minHeight: 56,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tick: {
    width: 26,
    height: 26,
    borderRadius: 13,
    borderWidth: 2,
    borderColor: colors.text3,
    alignItems: "center",
    justifyContent: "center",
  },
  tickOn: { borderColor: colors.up, backgroundColor: colors.up },
  tickMark: { color: "#06080f", fontFamily: fonts.bold, fontSize: 14 },
  title: {
    flex: 1,
    color: colors.text,
    fontFamily: fonts.medium,
    fontSize: 15,
  },
  hint: {
    color: colors.text2,
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    paddingLeft: 38,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
});
