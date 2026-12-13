// The More tab: everything that isn't a tab of its own, in groups, each line
// opening its screen. Staff and developer pages stay on the website
// (mobile/src/webPages.ts).

// The phone's parts, navigation, and the icons (each its own drawing).
import { useNavigation } from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  ChartCandlestick,
  ChartPie,
  CircleUserRound,
  Coins,
  HandCoins,
  LifeBuoy,
  ListChecks,
  Package,
  Settings,
  ShoppingCart,
  Smartphone,
  Store,
  UserPen,
  Vault,
} from "lucide-react-native";
// The session, the shared parts, and the screen list.
import { useSession } from "../session";
import { Header, Row, Screen, Section } from "../components/ui";
import type { MoreStack } from "../navigation";
import { colors } from "../theme";

export function MoreScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<MoreStack>>();
  const { account } = useSession();
  // One line that opens a screen.
  const open = (screen: keyof MoreStack) => () =>
    navigation.navigate(screen as never);

  return (
    <Screen testID="more-page" header={<Header title="More" />}>
      {/* Who is signed in, opening the profile. */}
      <Row
        testID="more-profile"
        icon={CircleUserRound}
        iconColor={colors.violetSoft}
        title={account.user.fullName}
        subtitle={account.user.email}
        chevron
        onPress={open("Profile")}
      />

      {/* More money. */}
      <Section>Money</Section>
      <Row
        testID="more-loans"
        icon={HandCoins}
        title="Loans"
        subtitle="A quote, asking, your loans"
        chevron
        onPress={open("Loans")}
      />
      <Row
        testID="more-insights"
        icon={ChartPie}
        title="Insights"
        subtitle="Where your money went this month"
        chevron
        onPress={open("Insights")}
      />

      {/* Crypto. */}
      <Section>Crypto</Section>
      <Row
        testID="more-markets"
        icon={ChartCandlestick}
        title="Markets"
        subtitle="Prices, buy and sell"
        chevron
        onPress={open("Markets")}
      />
      <Row
        testID="more-portfolio"
        icon={Coins}
        title="Portfolio"
        subtitle="What you hold and what it's worth"
        chevron
        onPress={open("Portfolio")}
      />
      <Row
        testID="more-wallet"
        icon={Vault}
        title="Wallet"
        subtitle="Send and swap coins"
        chevron
        onPress={open("Wallet")}
      />

      {/* The gear shop. */}
      <Section>Shop</Section>
      <Row
        testID="more-products"
        icon={Store}
        title="Products"
        subtitle="The gear shop"
        chevron
        onPress={open("Products")}
      />
      <Row
        testID="more-cart"
        icon={ShoppingCart}
        title="Cart"
        subtitle="What you're about to buy"
        chevron
        onPress={open("Cart")}
      />
      <Row
        testID="more-orders"
        icon={Package}
        title="Your orders"
        subtitle="Where each order is"
        chevron
        onPress={open("Orders")}
      />

      {/* Help. */}
      <Section>Help</Section>
      <Row
        testID="more-support"
        icon={LifeBuoy}
        title="Support"
        subtitle="Your questions and the answers"
        chevron
        onPress={open("Support")}
      />

      {/* The customer's own pages. */}
      <Section>You</Section>
      <Row
        testID="more-edit-profile"
        icon={UserPen}
        title="Edit profile"
        subtitle="Phone and address"
        chevron
        onPress={open("EditProfile")}
      />
      <Row
        testID="more-settings"
        icon={Settings}
        title="Settings"
        subtitle="Currency, number style, emails"
        chevron
        onPress={open("Settings")}
      />
      <Row
        testID="more-devices"
        icon={Smartphone}
        title="Devices"
        subtitle="Where you're signed in"
        chevron
        onPress={open("Devices")}
      />
      <Row
        testID="more-progress"
        icon={ListChecks}
        title="Practice progress"
        subtitle="The planted bugs you found"
        chevron
        onPress={open("Progress")}
      />
    </Screen>
  );
}
