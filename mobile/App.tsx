// Sandbox Bank's phone app. It asks the bank who is signed in, then shows the
// signed-out screens (Sign in, Create an account) or the five tabs (Home,
// Pay, Cards, Practice, More). Every amount follows the customer's Settings.
// A test opens it with a link (sandboxbank://open?runKey=…) that hands it the
// test's run key. A link can also name a screen (…&screen=cards, the list is
// src/links.ts): signed in, the app goes there; signed out, after sign-in.
// When the bank refuses this app as too old (426 APP_TOO_OLD), "Update
// required" shows over everything until the bank serves it again.

// React's state and effects, links, the safe area, navigation, and the icons.
import { useCallback, useEffect, useState } from "react";
import { ActivityIndicator, Linking, StyleSheet, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  CommonActions,
  DarkTheme,
  NavigationContainer,
  createNavigationContainerRef,
  type Theme,
} from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import {
  ArrowLeftRight,
  Bug,
  CreditCard,
  House,
  LayoutGrid,
  type LucideIcon,
} from "lucide-react-native";
// The bank's calls, money's format, the session, the screens, and the look.
import {
  BankError,
  onAppTooOld,
  setRunKey,
  whoAmI,
  type AppTooOld,
  type BankAccount,
} from "./src/api";
import { setMoneyFormat } from "./src/money";
import { LINK_SCREENS, linkScreenFrom } from "./src/links";
import { SessionContext } from "./src/session";
import { LoginScreen } from "./src/screens/LoginScreen";
import { SignUpScreen } from "./src/screens/SignUpScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { AccountScreen } from "./src/screens/AccountScreen";
import { NotificationsScreen } from "./src/screens/NotificationsScreen";
import {
  ReceiptScreen,
  ReviewScreen,
  TransferScreen,
} from "./src/screens/TransferScreens";
import {
  BillPayScreen,
  BillReceiptScreen,
  BillReviewScreen,
  PayHomeScreen,
  PayRequestScreen,
  RequestsScreen,
  ScheduleScreen,
} from "./src/screens/PayScreens";
import { CardsScreen } from "./src/screens/CardsScreen";
import { PracticeScreen } from "./src/screens/PracticeScreen";
import { MoreScreen } from "./src/screens/MoreScreen";
import { ProfileScreen } from "./src/screens/ProfileScreen";
import { LoansScreen } from "./src/screens/LoansScreen";
import { InsightsScreen } from "./src/screens/InsightsScreen";
import {
  CoinScreen,
  MarketsScreen,
  PortfolioScreen,
  TradeScreen,
  WalletScreen,
} from "./src/screens/CryptoScreens";
import {
  CartScreen,
  OrderScreen,
  OrdersScreen,
  ProductScreen,
  ProductsScreen,
} from "./src/screens/ShopScreens";
import { SupportScreen, TicketScreen } from "./src/screens/SupportScreens";
import { UpdateScreen } from "./src/screens/UpdateScreen";
import {
  DevicesScreen,
  EditProfileScreen,
  ProgressScreen,
  SettingsScreen,
} from "./src/screens/YouScreens";
import type {
  AuthStack,
  HomeStack,
  MoreStack,
  PayStack,
  Tabs,
} from "./src/navigation";
import { colors, fonts } from "./src/theme";

// The navigators: signed out, the tabs, and the three tabs with screens
// behind them.
const Auth = createNativeStackNavigator<AuthStack>();
const Tab = createBottomTabNavigator<Tabs>();
const HomeNav = createNativeStackNavigator<HomeStack>();
const PayNav = createNativeStackNavigator<PayStack>();
const MoreNav = createNativeStackNavigator<MoreStack>();
const noHeader = {
  headerShown: false,
  contentStyle: { backgroundColor: colors.bg },
};

// Navigation's own colours, matched to the app's dark look.
const theme: Theme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: colors.bg,
    card: colors.surface,
    text: colors.text,
    border: colors.lineStrong,
    primary: colors.violetSoft,
  },
};

// The navigation, for a link that opens a screen.
const navigationRef = createNavigationContainerRef();

// Whether the signed-in tabs are what the navigation shows now (not the
// sign-in screens), so a link's screen can be opened.
function tabsShown(): boolean {
  const names = navigationRef.isReady()
    ? (navigationRef.getRootState()?.routeNames ?? [])
    : [];
  return names.includes("HomeTab");
}

// The run key in a link, or null. Read by hand: the phone's URL support is
// partial.
function runKeyFrom(url: string | null | undefined): string | null {
  const match = url ? /[?&]runKey=([^&#]+)/.exec(url) : null;
  return match ? decodeURIComponent(match[1]) : null;
}

// Home, then an account's history or the notifications behind it.
function HomeTab() {
  return (
    <HomeNav.Navigator screenOptions={noHeader}>
      <HomeNav.Screen name="Home" component={HomeScreen} />
      <HomeNav.Screen name="Account" component={AccountScreen} />
      <HomeNav.Screen name="Notifications" component={NotificationsScreen} />
    </HomeNav.Navigator>
  );
}

// Pay: its menu, then sending money, bills and requests, each with its check
// and receipt.
function PayTab() {
  return (
    <PayNav.Navigator screenOptions={noHeader}>
      <PayNav.Screen name="PayHome" component={PayHomeScreen} />
      <PayNav.Screen name="Transfer" component={TransferScreen} />
      <PayNav.Screen name="Review" component={ReviewScreen} />
      <PayNav.Screen name="Receipt" component={ReceiptScreen} />
      <PayNav.Screen name="BillPay" component={BillPayScreen} />
      <PayNav.Screen name="BillReview" component={BillReviewScreen} />
      <PayNav.Screen name="BillReceipt" component={BillReceiptScreen} />
      <PayNav.Screen name="Schedule" component={ScheduleScreen} />
      <PayNav.Screen name="Requests" component={RequestsScreen} />
      <PayNav.Screen name="PayRequest" component={PayRequestScreen} />
    </PayNav.Navigator>
  );
}

// More: its menu, then everything else.
function MoreTab() {
  return (
    <MoreNav.Navigator screenOptions={noHeader}>
      <MoreNav.Screen name="More" component={MoreScreen} />
      <MoreNav.Screen name="Profile" component={ProfileScreen} />
      <MoreNav.Screen name="Loans" component={LoansScreen} />
      <MoreNav.Screen name="Insights" component={InsightsScreen} />
      <MoreNav.Screen name="Markets" component={MarketsScreen} />
      <MoreNav.Screen name="Coin" component={CoinScreen} />
      <MoreNav.Screen name="Trade" component={TradeScreen} />
      <MoreNav.Screen name="Portfolio" component={PortfolioScreen} />
      <MoreNav.Screen name="Wallet" component={WalletScreen} />
      <MoreNav.Screen name="Products" component={ProductsScreen} />
      <MoreNav.Screen name="Product" component={ProductScreen} />
      <MoreNav.Screen name="Cart" component={CartScreen} />
      <MoreNav.Screen name="Orders" component={OrdersScreen} />
      <MoreNav.Screen name="Order" component={OrderScreen} />
      <MoreNav.Screen name="Support" component={SupportScreen} />
      <MoreNav.Screen name="Ticket" component={TicketScreen} />
      <MoreNav.Screen name="EditProfile" component={EditProfileScreen} />
      <MoreNav.Screen name="Settings" component={SettingsScreen} />
      <MoreNav.Screen name="Devices" component={DevicesScreen} />
      <MoreNav.Screen name="Progress" component={ProgressScreen} />
    </MoreNav.Navigator>
  );
}

// Each tab's icon, its own drawing; Home is always green and Practice always
// red, like the website's menu.
function tabIcon(Icon: LucideIcon, fixed?: string) {
  return ({ focused }: { focused: boolean }) => (
    <Icon
      color={fixed ?? (focused ? colors.violetSoft : colors.text3)}
      size={22}
    />
  );
}

export default function App() {
  // Who is signed in (undefined while the app asks the bank), and the bank's
  // message when it can't be reached.
  const [account, setAccount] = useState<BankAccount | null | undefined>();
  const [problem, setProblem] = useState<string | null>(null);
  // A screen a link asked for, until it is opened, and whether the tabs are
  // showing (a link's screen opens only then: after sign-in when signed out).
  const [linkScreen, setLinkScreen] = useState<string | null>(null);
  const [tabsReady, setTabsReady] = useState(false);
  // The bank's two versions once it refuses this app as too old; null while
  // it serves it.
  const [tooOld, setTooOld] = useState<AppTooOld | null>(null);

  // Any call the bank refuses as too old shows "Update required".
  useEffect(() => onAppTooOld(setTooOld), []);

  // Check again: ask the bank who is signed in. Served: "Update required"
  // goes and the app carries on. Still too old: it stays (the refusal has set
  // the versions again). No answer at all: Sign in, with the reason.
  const checkAgain = useCallback(async () => {
    try {
      const next = await whoAmI();
      setTooOld(null);
      setProblem(null);
      setAccount(next);
    } catch (error) {
      if (error instanceof BankError && error.status === 426) return;
      setTooOld(null);
      setAccount(null);
      setProblem(error instanceof BankError ? error.message : String(error));
    }
  }, []);

  // Ask the bank who is signed in. No answer at all leaves Sign in with the
  // reason on it.
  const refresh = useCallback(async () => {
    try {
      setAccount(await whoAmI());
      setProblem(null);
    } catch (error) {
      setAccount(null);
      setProblem(error instanceof BankError ? error.message : String(error));
    }
  }, []);

  // A link that carries a run key: keep it for every call from now on, and
  // ask the bank again. A link that names a screen: open it (below).
  const openLink = useCallback(
    (url: string | null | undefined) => {
      const screen = linkScreenFrom(url);
      if (screen) setLinkScreen(screen);
      const key = runKeyFrom(url);
      if (!key) return;
      setRunKey(key);
      void refresh();
    },
    [refresh],
  );

  // The link's screen, once someone is signed in and the tabs are showing.
  useEffect(() => {
    if (!linkScreen || !account || !tabsReady) return;
    const target = LINK_SCREENS[linkScreen];
    navigationRef.dispatch(
      CommonActions.navigate({
        name: target.tab,
        params: target.screen ? { screen: target.screen } : undefined,
      }),
    );
    setLinkScreen(null);
  }, [linkScreen, account, tabsReady]);

  // On start: the link the app was opened with, then any link that arrives
  // while it is open. Then ask the bank who is signed in.
  useEffect(() => {
    Linking.getInitialURL().then(openLink);
    const subscription = Linking.addEventListener("url", ({ url }) =>
      openLink(url),
    );
    void refresh();
    return () => subscription.remove();
  }, [openLink, refresh]);

  // Sign-in and sign-up both land here; the problem line goes with them.
  const signedIn = (next: BankAccount) => {
    setProblem(null);
    setAccount(next);
  };

  // Every amount follows the signed-in customer's Settings (US dollars when
  // nobody is). Set before any screen draws, so none shows the old style.
  setMoneyFormat(account ? account.settings : undefined);

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      {tooOld ? (
        // The bank no longer serves this app: nothing else shows.
        <UpdateScreen info={tooOld} onCheckAgain={checkAgain} />
      ) : account === undefined ? (
        // Asking the bank.
        <View style={styles.center} testID="app-loading">
          <ActivityIndicator color={colors.violetSoft} />
        </View>
      ) : (
        <NavigationContainer
          ref={navigationRef}
          theme={theme}
          onReady={() => setTabsReady(tabsShown())}
          onStateChange={() => setTabsReady(tabsShown())}
        >
          {account ? (
            // Signed in: the five tabs. Back from another tab goes to Home first.
            <SessionContext.Provider value={{ account, setAccount }}>
              <Tab.Navigator
                backBehavior="firstRoute"
                screenOptions={{
                  headerShown: false,
                  tabBarActiveTintColor: colors.text,
                  tabBarInactiveTintColor: colors.text3,
                  tabBarStyle: {
                    backgroundColor: colors.surface,
                    borderTopColor: colors.lineStrong,
                  },
                  tabBarLabelStyle: { fontFamily: fonts.medium, fontSize: 11 },
                }}
              >
                <Tab.Screen
                  name="HomeTab"
                  component={HomeTab}
                  options={{
                    title: "Home",
                    tabBarIcon: tabIcon(House, colors.up),
                    tabBarButtonTestID: "tab-home",
                  }}
                />
                <Tab.Screen
                  name="PayTab"
                  component={PayTab}
                  options={{
                    title: "Pay",
                    tabBarIcon: tabIcon(ArrowLeftRight),
                    tabBarButtonTestID: "tab-pay",
                  }}
                />
                <Tab.Screen
                  name="Cards"
                  component={CardsScreen}
                  options={{
                    tabBarIcon: tabIcon(CreditCard),
                    tabBarButtonTestID: "tab-cards",
                  }}
                />
                <Tab.Screen
                  name="Practice"
                  component={PracticeScreen}
                  options={{
                    tabBarIcon: tabIcon(Bug, colors.down),
                    tabBarButtonTestID: "tab-practice",
                  }}
                />
                <Tab.Screen
                  name="MoreTab"
                  component={MoreTab}
                  options={{
                    title: "More",
                    tabBarIcon: tabIcon(LayoutGrid),
                    tabBarButtonTestID: "tab-more",
                  }}
                />
              </Tab.Navigator>
            </SessionContext.Provider>
          ) : (
            // Signed out: Sign in, and Create an account behind it.
            <Auth.Navigator screenOptions={noHeader}>
              <Auth.Screen name="SignIn">
                {() => <LoginScreen onSignedIn={signedIn} problem={problem} />}
              </Auth.Screen>
              <Auth.Screen name="SignUp">
                {() => <SignUpScreen onSignedIn={signedIn} />}
              </Auth.Screen>
            </Auth.Navigator>
          )}
        </NavigationContainer>
      )}
    </SafeAreaProvider>
  );
}

// The waiting screen.
const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.bg,
  },
});
