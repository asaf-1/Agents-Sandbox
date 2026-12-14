// Android's Back button on the phone (Part 5 of
// md/plans/mobile-app-plan.md), both ways on every screen: open a screen,
// press Back, and land where it was opened from. From a tab, Back goes to
// Home first; from Home, it leaves the app, which comes back still signed in.

// The run key; scrolling, which app is in front, bringing it back; signing
// in; the customer; the result block; the screens.
import { uniqueRunKey } from "../../framework/helpers/testData";
import {
  appInFront,
  bringAppBack,
  scrollTo,
} from "../../framework/mobile/android";
import { signInOnPhone } from "../../framework/mobile/app";
import {
  accountsOf,
  coinSymbols,
  signUpCustomer,
} from "../../framework/mobile/bankApi";
import { expected, fact, step } from "../../framework/mobile/resultBlock";
import { HomeScreen } from "../../framework/mobile/screens/HomeScreen";
import { Tabs } from "../../framework/mobile/screens/Tabs";
import { TradeScreen } from "../../framework/mobile/screens/TradeScreen";

// The screens, found by their testIDs.
const home = new HomeScreen();
const tabs = new Tabs();
const trade = new TradeScreen();

// Each line of the More tab, and the screen it opens (its testID).
const MORE_SCREENS: [string, string][] = [
  ["profile", "profile-page"],
  ["loans", "loans-page"],
  ["insights", "insights-page"],
  ["markets", "markets-page"],
  ["portfolio", "portfolio-page"],
  ["wallet", "wallet-page"],
  ["products", "products-page"],
  ["cart", "cart-page"],
  ["orders", "shop-orders-page"],
  ["support", "support-page"],
  ["edit-profile", "edit-profile-page"],
  ["settings", "settings-page"],
  ["devices", "devices-page"],
  ["progress", "progress-page"],
];

// Each line of the Pay tab, and the screen it opens.
const PAY_SCREENS: [string, string][] = [
  ["pay-transfer", "transfer-page"],
  ["pay-bills", "bills-page"],
  ["pay-requests", "requests-page"],
];

// Opens a screen from a line, then Back: the screen shows, then the one it
// was opened from shows again.
async function inAndBack(line: string, screen: string, from: string) {
  await step(`${line} opens ${screen}; Back returns to ${from}`, async () => {
    await (await scrollTo(line)).click();
    await expect($(`id=${screen}`)).toBeDisplayed({
      message: `${line} opens ${screen}`,
    });
    await driver.back();
    await expect($(`id=${from}`)).toBeDisplayed({
      message: `Back from ${screen} returns to ${from}`,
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
    await $("id=more-page").waitForDisplayed();
    for (const [line, screen] of MORE_SCREENS) {
      await inAndBack(`more-${line}`, screen, "more-page");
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
    await $("id=pay-page").waitForDisplayed();
    for (const [line, screen] of PAY_SCREENS) {
      await inAndBack(line, screen, "pay-page");
    }
    await step("Back on Pay goes to Home", async () => {
      await driver.back();
      await expect(home.page).toBeDisplayed({
        message: "Back from another tab goes to Home first",
      });
    });

    // Home's screens.
    await inAndBack(`bank-account-${checking.id}`, "account-page", "home-page");
    await inAndBack("home-notifications", "notifications-page", "home-page");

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
      await $("id=more-page").waitForDisplayed();
      await (await scrollTo("more-markets")).click();
      await trade.coinLine(symbol).click();
      await trade.buy.click();
      await expect(trade.page).toBeDisplayed({ message: "Buy opens Trade" });
    });

    // Backwards, one screen at a time.
    for (const [screen, name] of [
      ["coin-page", "the coin"],
      ["markets-page", "Markets"],
      ["more-page", "More"],
    ]) {
      await step(`Back shows ${name}`, async () => {
        await driver.back();
        await expect($(`id=${screen}`)).toBeDisplayed({
          message: `Back shows ${name}`,
        });
      });
    }
  });
});
