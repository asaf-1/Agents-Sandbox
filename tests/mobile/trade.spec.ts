// Buying a coin on the phone (Part 5 of md/plans/mobile-app-plan.md): the
// bank's price, Buy now, and the coins held, the same number the bank has.
//
// The trade screen counts the held price down every second, so Android never
// has a still screen, and Appium would wait its 10-second idle limit before
// every step (found in Part 4). The test sets that limit low for this screen
// and waits for each element to show (waitForDisplayed), never by the clock
// (the iron rule, 2026-12-13); the limit is put back afterwards.

// The run key; scrolling; signing in; the customer, money, the coins and what
// the bank holds for them; the result block; the screens.
import { uniqueRunKey } from "../../framework/helpers/testData";
import { hideKeyboardIfShown, scrollTo } from "../../framework/mobile/android";
import { signInOnPhone } from "../../framework/mobile/app";
import {
  accountsOf,
  coinSymbols,
  deposit,
  heldQuantity,
  signUpCustomer,
} from "../../framework/mobile/bankApi";
import { expected, fact, step } from "../../framework/mobile/resultBlock";
import { Tabs } from "../../framework/mobile/screens/Tabs";
import { TradeScreen } from "../../framework/mobile/screens/TradeScreen";

// The screens, found by their testIDs.
const tabs = new Tabs();
const trade = new TradeScreen();

// Appium's own idle limit (milliseconds), and the low one for the trade
// screen.
const IDLE_DEFAULT = 10_000;
const IDLE_TRADE = 100;

describe("Buying a coin on the phone app", () => {
  it("a buy at the bank's price leaves the customer holding what the bank says", async () => {
    expected(
      "$100 of the first coin: the price shows, Buy now says Bought, and Trade shows the same quantity the bank's portfolio has",
    );

    // The customer with money for it, and the first coin on the list.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking] = (await accountsOf(customer)).accounts;
    await deposit(customer, checking.id, 20_000);
    const [symbol] = await coinSymbols(customer);
    fact("coin", symbol);
    await signInOnPhone(customer, uniqueRunKey("mobile-trade-buy"));

    // To the coin's Trade screen: nothing held yet.
    await step(`open More, Markets, ${symbol}, then Buy`, async () => {
      await tabs.more.click();
      await $("id=more-page").waitForDisplayed();
      await (await scrollTo("more-markets")).click();
      await trade.coinLine(symbol).click();
      await trade.buy.click();
      await expect(trade.held).toHaveText(`You hold no ${symbol}.`, {
        message: "a new customer holds none of the coin",
      });
    });

    try {
      await driver.updateSettings({ waitForIdleTimeout: IDLE_TRADE });

      // The bank's price for $100, held for a few seconds, then Buy now.
      await step("type $100 and get the bank's price", async () => {
        await trade.amount.setValue("100");
        await hideKeyboardIfShown();
        await trade.getPrice.click();
        await trade.confirm.waitForDisplayed({
          timeoutMsg: "the bank's price never showed",
        });
      });
      await step("press Buy now; the app says Bought", async () => {
        await trade.confirm.click();
        await expect(trade.done).toHaveText(expect.stringContaining(`Bought`), {
          message: "the app confirms the buy",
        });
      });

      // What the app says is held is what the bank holds.
      await step("Trade shows the quantity the bank holds", async () => {
        const quantity = await heldQuantity(customer, symbol);
        fact("held", `${quantity} ${symbol}`);
        expect(quantity).not.toBeNull();
        await expect(trade.held).toHaveText(`You hold ${quantity} ${symbol}.`, {
          message: "the app's quantity is the bank's",
        });
      });
    } finally {
      await driver.updateSettings({ waitForIdleTimeout: IDLE_DEFAULT });
    }
  });
});
