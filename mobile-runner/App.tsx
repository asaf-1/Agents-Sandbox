// The test runner's phone app. It asks the runner who is signed in, then shows
// Sign in, or the six tabs (Dashboard, Run, History, Reports, Triage,
// Settings) with the
// other screens opening over them. Every run starts from one sheet, "Run
// this?", which sits over everything. An app too old for the runner shows
// "Update required" and nothing else.

// React, the phone's clock bar, the safe area, navigation, and the icons.
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  DarkTheme,
  DefaultTheme,
  NavigationContainer,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import {
  createBottomTabNavigator,
  type BottomTabBarProps,
} from "@react-navigation/bottom-tabs";
// The app's own: who is signed in, the look, and the screens.
import { loadSession, useRunner } from "./src/store";
import { fonts, useColors, useIsDark } from "./src/theme";
import { navigationRef, type Root, type Tabs } from "./src/navigation";
import { Icon, type IconName } from "./src/icons";
import { RunSheet } from "./src/components/sheets";
import { AuthScreen } from "./src/screens/AuthScreen";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { RunScreen } from "./src/screens/RunScreen";
import { HistoryScreen } from "./src/screens/HistoryScreen";
import { ReportsScreen } from "./src/screens/ReportsScreen";
import { SettingsScreen } from "./src/screens/SettingsScreen";
import { RunViewScreen } from "./src/screens/RunViewScreen";
import { LogScreen } from "./src/screens/LogScreen";
import { OptionsScreen } from "./src/screens/OptionsScreen";
import { TriageScreen } from "./src/screens/TriageScreen";
import { UsersScreen } from "./src/screens/UsersScreen";
import { UpdateScreen } from "./src/screens/UpdateScreen";

const Stack = createNativeStackNavigator<Root>();
const Tab = createBottomTabNavigator<Tabs>();

// Each tab's icon, the runner page's own, and how big its drawing is inside
// its 24 by 24 square. The gear fills nearly all of its square and the others
// less, so one size for all would look like six sizes (Asaf, 2026-12-19:
// "icons or button need to be same size"). Run's triangle is drawn with a line
// here, like the other five: filled, it looked the biggest.
const TAB_ICONS: Record<keyof Tabs, { name: IconName; drawn: number }> = {
  Dashboard: { name: "grid", drawn: 17.75 },
  Run: { name: "start", drawn: 16.4 },
  History: { name: "list", drawn: 17.75 },
  Reports: { name: "gauge", drawn: 18.4 },
  Triage: { name: "target", drawn: 18.75 },
  Settings: { name: "gear", drawn: 21.45 },
};
// How big every tab's drawing looks, and how thick its lines are.
const DRAWN = 18;
const LINE = 1.7;

// A tab's icon at that size, in a box of one size, so the names line up too.
function TabIcon({ tab, color }: { tab: keyof Tabs; color: string }) {
  const { name, drawn } = TAB_ICONS[tab];
  const size = (DRAWN * 24) / drawn;
  return (
    <View style={styles.tabIcon}>
      <Icon name={name} size={size} weight={(LINE * 24) / size} color={color} />
    </View>
  );
}

// The bar at the bottom: six tabs of one size, the one in view marked by a
// line over it.
function TabBar({ state, navigation }: BottomTabBarProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  // All six names in one size, the largest at which "Dashboard", the longest,
  // is whole on this phone.
  const { width } = useWindowDimensions();
  const nameSize = Math.min(11, width / state.routes.length / 5.7);
  return (
    <View
      style={[
        styles.bar,
        {
          backgroundColor: colors.surface,
          borderTopColor: colors.line,
          paddingBottom: insets.bottom,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const on = index === state.index;
        const name = route.name as keyof Tabs;
        return (
          <Pressable
            key={route.key}
            testID={`tab-${name.toLowerCase()}`}
            accessibilityRole="tab"
            accessibilityLabel={name}
            accessibilityState={{ selected: on }}
            onPress={() => {
              const event = navigation.emit({
                type: "tabPress",
                target: route.key,
                canPreventDefault: true,
              });
              if (!on && !event.defaultPrevented) navigation.navigate(name);
            }}
            style={({ pressed }) => [
              styles.tab,
              pressed && { backgroundColor: colors.surface3 },
            ]}
          >
            <View
              style={[
                styles.mark,
                { backgroundColor: on ? colors.accent : "transparent" },
              ]}
            />
            <TabIcon tab={name} color={on ? colors.ink : colors.ink3} />
            <Text
              numberOfLines={1}
              allowFontScaling={false}
              style={[
                styles.tabName,
                { color: on ? colors.ink : colors.ink3, fontSize: nameSize },
                on && { fontFamily: fonts.semibold },
              ]}
            >
              {name}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// The six tabs. Back goes to the tab the user came from, then leaves the app.
function TabsScreen() {
  return (
    <Tab.Navigator
      backBehavior="history"
      screenOptions={{ headerShown: false }}
      tabBar={(props) => <TabBar {...props} />}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Run" component={RunScreen} />
      <Tab.Screen name="History" component={HistoryScreen} />
      <Tab.Screen name="Reports" component={ReportsScreen} />
      <Tab.Screen name="Triage" component={TriageScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

// The live runner is on a free server that sleeps when nobody uses it, and its
// first answer can take up to a minute while it wakes (Part 7 of
// md/plans/runner-app-plan.md). A spinner alone looks broken, so after a few
// seconds the first screen says what is going on.
const WAKING_AFTER_MS = 3000;
function Waking() {
  const colors = useColors();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), WAKING_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  if (!slow) return null;
  return (
    <View style={styles.waking} testID="boot-waking">
      <Text style={[styles.wakingTitle, { color: colors.ink }]}>
        Waking up the test runner
      </Text>
      <Text style={[styles.wakingText, { color: colors.ink2 }]}>
        When nobody has used it for a while it goes to sleep, and the first
        answer can take up to a minute.
      </Text>
    </View>
  );
}

export default function App() {
  const colors = useColors();
  const dark = useIsDark();
  const session = useRunner((state) => state.session);
  const tooOld = useRunner((state) => state.tooOld);
  // Who is signed in, once, on start.
  useEffect(() => {
    void loadSession();
  }, []);

  // Navigation's own colours, matched to the theme that is on.
  const base = dark ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: {
      ...base.colors,
      background: colors.bg,
      card: colors.surface,
      text: colors.ink,
      border: colors.line,
      primary: colors.accent,
    },
  };
  return (
    <SafeAreaProvider style={{ backgroundColor: colors.bg }}>
      <StatusBar style={dark ? "light" : "dark"} />
      {tooOld ? (
        // The runner no longer serves this app: nothing else shows.
        <UpdateScreen versions={tooOld} />
      ) : session === undefined ? (
        // Asking the runner.
        <View
          style={[styles.center, { backgroundColor: colors.bg }]}
          testID="boot-screen"
        >
          <ActivityIndicator color={colors.ink2} />
          <Waking />
        </View>
      ) : session === null ? (
        <AuthScreen />
      ) : (
        <NavigationContainer ref={navigationRef} theme={theme}>
          <Stack.Navigator
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
            }}
          >
            <Stack.Screen name="Tabs" component={TabsScreen} />
            <Stack.Screen name="RunView" component={RunViewScreen} />
            <Stack.Screen name="Log" component={LogScreen} />
            <Stack.Screen name="Options" component={OptionsScreen} />
            <Stack.Screen name="Users" component={UsersScreen} />
          </Stack.Navigator>
          <RunSheet />
        </NavigationContainer>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: "center", justifyContent: "center" },
  waking: {
    marginTop: 20,
    paddingHorizontal: 32,
    alignItems: "center",
    gap: 6,
  },
  wakingTitle: {
    fontFamily: fonts.semibold,
    fontSize: 17,
    textAlign: "center",
  },
  wakingText: {
    fontFamily: fonts.regular,
    fontSize: 14,
    lineHeight: 20,
    textAlign: "center",
  },
  bar: { flexDirection: "row", borderTopWidth: 1 },
  tab: {
    flex: 1,
    flexBasis: 0,
    minWidth: 0,
    minHeight: 60,
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
    borderRadius: 14,
  },
  mark: {
    position: "absolute",
    top: 0,
    width: 34,
    height: 3,
    borderBottomLeftRadius: 3,
    borderBottomRightRadius: 3,
  },
  tabIcon: {
    width: 34,
    height: 26,
    alignItems: "center",
    justifyContent: "center",
  },
  tabName: { fontFamily: fonts.medium },
});
