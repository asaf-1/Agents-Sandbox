// Android's Back button on the phone (Part 5 of
// md/plans/mobile-app-plan.md), both ways on every screen: open a screen,
// press Back, and land where it was opened from. From a tab, Back goes to
// Home first; from Home, it leaves the app, which comes back still signed in.

// The run key; scrolling, which app is in front, bringing it back; signing
// in; the customer; the result block; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import {
  appInFront,
  bringAppBack,
  scrollTo,
} from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import {
  accountsOf,
  coinSymbols,
  signUpCustomer,
} from "../../../framework/mobile/bankApi";
import type { AnyPage } from "../../../framework/mobile/look";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import { AccountPage } from "../../../framework/mobile/pom/money/AccountPage";
import { BillPayPage } from "../../../framework/mobile/pom/money/BillPayPage";
import { CartPage } from "../../../framework/mobile/pom/shop/CartPage";
import { CoinPage } from "../../../framework/mobile/pom/exchange/CoinPage";
import { DevicesPage } from "../../../framework/mobile/pom/you/DevicesPage";
import { EditProfilePage } from "../../../framework/mobile/pom/you/EditProfilePage";
import { HomePage } from "../../../framework/mobile/pom/home/HomePage";
import { InsightsPage } from "../../../framework/mobile/pom/money/InsightsPage";
import { LoansPage } from "../../../framework/mobile/pom/money/LoansPage";
import { MarketsPage } from "../../../framework/mobile/pom/exchange/MarketsPage";
import { MorePage } from "../../../framework/mobile/pom/shell/MorePage";
import { NotificationsPage } from "../../../framework/mobile/pom/you/NotificationsPage";
import { OrdersPage } from "../../../framework/mobile/pom/shop/OrdersPage";
import { PayHomePage } from "../../../framework/mobile/pom/money/PayHomePage";
import { PortfolioPage } from "../../../framework/mobile/pom/exchange/PortfolioPage";
import { ProductsPage } from "../../../framework/mobile/pom/shop/ProductsPage";
import { ProfilePage } from "../../../framework/mobile/pom/you/ProfilePage";
import { ProgressPage } from "../../../framework/mobile/pom/practice/ProgressPage";
import { RequestsPage } from "../../../framework/mobile/pom/money/RequestsPage";
import { SettingsPage } from "../../../framework/mobile/pom/you/SettingsPage";
import { SupportPage } from "../../../framework/mobile/pom/you/SupportPage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";
import { TradePage } from "../../../framework/mobile/pom/exchange/TradePage";
import { TransferPage } from "../../../framework/mobile/pom/money/TransferPage";
import { WalletPage } from "../../../framework/mobile/pom/exchange/WalletPage";

// The screens, found by their testIDs.
const home = new HomePage();
const tabs = new Tabs();
const more = new MorePage();
const pay = new PayHomePage();
const markets = new MarketsPage();
const coin = new CoinPage();
const trade = new TradePage();

// Something on the screen.
type Part = AnyPage["page"];

// Each line of the More tab, and the screen it opens.
const MORE_SCREENS: [string, AnyPage][] = [
  ["profile", new ProfilePage()],
  ["loans", new LoansPage()],
  ["insights", new InsightsPage()],
  ["markets", markets],
  ["portfolio", new PortfolioPage()],
  ["wallet", new WalletPage()],
  ["products", new ProductsPage()],
  ["cart", new CartPage()],
  ["orders", new OrdersPage()],
  ["support", new SupportPage()],
  ["edit-profile", new EditProfilePage()],
  ["settings", new SettingsPage()],
  ["devices", new DevicesPage()],
  ["progress", new ProgressPage()],
];

// Each line of the Pay tab, and the screen it opens.
const PAY_SCREENS: [string, () => Part, AnyPage][] = [
  ["Send money", () => pay.transfer, new TransferPage()],
  ["Pay a bill", () => pay.bills, new BillPayPage()],
  ["Money requests", () => pay.requests, new RequestsPage()],
];

// Opens a screen from a line, then Back: the screen shows, then the one it
// was opened from shows again.
async function inAndBack(
  name: string,
  line: Part,
  screen: AnyPage,
  from: AnyPage,
) {
  await step(`${name} opens its screen; Back returns`, async () => {
    await (await scrollTo(line)).click();
    await expect(screen.page).toBeDisplayed({
      message: `${name} opens its screen`,
    });
    await driver.back();
    await expect(from.page).toBeDisplayed({
      message: `Back from ${name} returns to where it was opened from`,
    });
  });
}

describe("Android's Back button on the phone app", () => {
  it("Back from every screen behind More returns to More", async () => {
    expected(
      "each of the 14 lines of More opens its screen, and Back from it shows More again",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    await signInOnPhone(customer, uniqueRunKey("mobile-back-more"));
    await tabs.more.click();
    await more.page.waitForDisplayed();
    for (const [line, screen] of MORE_SCREENS) {
      await inAndBack(line, more.line(line), screen, more);
    }
    fact("screens", MORE_SCREENS.length);
  });

  it("Back from Pay's and Home's screens returns, a tab goes back to Home, and Home leaves the app", async () => {
    expected(
      "Pay's 3 screens and Home's account and notifications return on Back; Back on Pay shows Home; Back on Home leaves the app, which comes back signed in",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking] = (await accountsOf(customer)).accounts;
    await signInOnPhone(customer, uniqueRunKey("mobile-back-pay-home"));

    // Pay's screens, then Back on the Pay tab itself goes to Home.
    await tabs.pay.click();
    await pay.page.waitForDisplayed();
    for (const [name, line, screen] of PAY_SCREENS) {
      await inAndBack(name, line(), screen, pay);
    }
    await step("Back on Pay goes to Home", async () => {
      await driver.back();
      await expect(home.page).toBeDisplayed({
        message: "Back from another tab goes to Home first",
      });
    });

    // Home's screens.
    await inAndBack(
      "Checking",
      home.account(checking.id),
      new AccountPage(),
      home,
    );
    await inAndBack(
      "the bell",
      home.notifications,
      new NotificationsPage(),
      home,
    );

    // Back on Home leaves the app; it comes back signed in.
    await step("Back on Home leaves the app", async () => {
      await driver.back();
      await driver.waitUntil(async () => !(await appInFront()), {
        timeoutMsg: "Back on Home never left the app",
      });
    });
    await step("the app comes back signed in", async () => {
      await bringAppBack();
      await expect(home.greeting).toBeDisplayed({
        message: "the app comes back on Home, still signed in",
      });
    });
  });

  it("Back walks a trade backwards: Trade, the coin, Markets, More", async () => {
    expected(
      "More → Markets → a coin → Buy opens Trade; Back three times shows the coin, Markets and More in turn",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [symbol] = await coinSymbols(customer);
    fact("coin", symbol);
    await signInOnPhone(customer, uniqueRunKey("mobile-back-trade"));

    // Forward: More, Markets, the coin, Buy.
    await step(`open More, Markets, ${symbol}, then Buy`, async () => {
      await tabs.more.click();
      await more.page.waitForDisplayed();
      await (await scrollTo(more.line("markets"))).click();
      await markets.coinLine(symbol).click();
      await coin.buy.click();
      await expect(trade.page).toBeDisplayed({ message: "Buy opens Trade" });
    });

    // Backwards, one screen at a time.
    for (const [screen, name] of [
      [coin, "the coin"],
      [markets, "Markets"],
      [more, "More"],
    ] as [AnyPage, string][]) {
      await step(`Back shows ${name}`, async () => {
        await driver.back();
        await expect(screen.page).toBeDisplayed({
          message: `Back shows ${name}`,
        });
      });
    }
  });
});
