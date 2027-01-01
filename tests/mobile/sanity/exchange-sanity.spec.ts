// Sanity for the crypto screens of the bank's phone app: Markets, a coin, Trade,
// Portfolio and Wallet.
//
// Every button, switch, choice and link is pressed, and each does what it says. A
// refusal is never here: those are in tests/mobile/functional/negative.

// The run key; the keyboard, pulling and scrolling; signing in; the bank's side;
// looking at a screen; the result block; the way to a screen; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import {
  hideKeyboardIfShown,
  pullDown,
  scrollTo,
} from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import {
  accountsOf,
  addressOf,
  buyCoin,
  coinSymbols,
  deposit,
  heldQuantity,
  signUpCustomer,
  usd,
} from "../../../framework/mobile/bankApi";
import { backTo, choose, isOpen } from "../../../framework/mobile/look";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import {
  openFromMore,
  signedIn,
  whileTheScreenCounts,
} from "../../../framework/mobile/steps";
import { AccountPage } from "../../../framework/mobile/pom/money/AccountPage";
import { CoinPage } from "../../../framework/mobile/pom/exchange/CoinPage";
import { MarketsPage } from "../../../framework/mobile/pom/exchange/MarketsPage";
import { PortfolioPage } from "../../../framework/mobile/pom/exchange/PortfolioPage";
import { TradePage } from "../../../framework/mobile/pom/exchange/TradePage";
import { WalletPage } from "../../../framework/mobile/pom/exchange/WalletPage";

// The screens, found by their testIDs.
const account = new AccountPage();
const markets = new MarketsPage();
const coin = new CoinPage();
const trade = new TradePage();
const portfolio = new PortfolioPage();
const wallet = new WalletPage();

describe("Sanity: crypto in the phone app", () => {
  it("Markets: a coin's line opens the coin", async () => {
    expected("the first coin's line opens its screen, and Back returns");
    const customer = await signedIn("mobile-sanity-markets");
    const [symbol] = await coinSymbols(customer);
    await openFromMore("markets");
    await isOpen("Markets", markets);
    await markets.coinLine(symbol).click();
    await isOpen("the coin", coin);
    await backTo("Markets", markets);
  });

  it("A coin: every range, Buy, and Sell", async () => {
    expected(
      "1h, 7d, 30d and 24h can each be chosen with the chart on the screen; Buy opens Trade on Buy, and Sell on Sell",
    );
    const customer = await signedIn("mobile-sanity-coin");
    const [symbol] = await coinSymbols(customer);
    await openFromMore("markets");
    await isOpen("Markets", markets);
    await markets.coinLine(symbol).click();
    await isOpen("the coin", coin);
    for (const range of ["1h", "7d", "30d", "24h"]) {
      await step(`the last ${range}`, async () => {
        await choose(range, coin.range(range));
        await expect(coin.chart).toBeDisplayed({
          message: "the chart is on the screen",
        });
      });
    }
    for (const side of ["buy", "sell"] as const) {
      await step(`${side} opens Trade on ${side}`, async () => {
        await (await scrollTo(coin[side])).click();
        await isOpen("Trade", trade);
        await expect(trade.side(side)).toHaveAttribute("selected", "true", {
          message: `Trade opens on ${side}`,
        });
        await backTo("the coin", coin);
      });
    }
  });

  it("Trade: Buy and Sell, the account, Get a price, and Buy now", async () => {
    expected(
      "Sell, then Buy can be chosen; Savings can be chosen; Get a price shows $50.00 to pay; Buy now says Bought",
    );
    const customer = await signedIn("mobile-sanity-trade");
    const [, savings] = (await accountsOf(customer)).accounts;
    await deposit(customer, savings.id, 10_000);
    const [symbol] = await coinSymbols(customer);
    await openFromMore("markets");
    await isOpen("Markets", markets);
    await markets.coinLine(symbol).click();
    await isOpen("the coin", coin);
    await (await scrollTo(coin.buy)).click();
    await isOpen("Trade", trade);
    await step("choose Sell, then Buy, and Savings", async () => {
      await choose("Sell", trade.side("sell"));
      await choose("Buy", trade.side("buy"));
      await choose("Savings", trade.account(savings.id));
    });
    // The held price counts down every second (framework/mobile/steps.ts).
    await whileTheScreenCounts(async () => {
      await step("Get a price", async () => {
        await (await scrollTo(trade.amount, "up")).setValue("50");
        await hideKeyboardIfShown();
        await (await scrollTo(trade.getPrice)).click();
        await expect(await scrollTo(trade.quoteNet)).toHaveText(usd(5000), {
          message: "the price says what will be paid",
        });
      });
      await step("Buy now", async () => {
        await (await scrollTo(trade.confirm)).click();
        await expect(await scrollTo(trade.done)).toHaveText(
          expect.stringContaining("Bought"),
          { message: "the app confirms the buy" },
        );
      });
    });
  });

  it("Portfolio: Open Markets while it is empty, and a coin's line", async () => {
    expected(
      "with no coins, Open Markets opens Markets; once a coin is bought, its line opens the coin",
    );
    const customer = await signedIn("mobile-sanity-portfolio");
    const [checking] = (await accountsOf(customer)).accounts;
    const [symbol] = await coinSymbols(customer);
    await openFromMore("portfolio");
    await isOpen("Portfolio", portfolio);
    await step("Open Markets", async () => {
      await portfolio.toMarkets.click();
      await isOpen("Markets", markets);
      await backTo("Portfolio", portfolio);
    });
    await step("buy a coin by API, and pull the screen down", async () => {
      await deposit(customer, checking.id, 10_000);
      await buyCoin(customer, symbol, 5_000);
      await pullDown(portfolio.page);
      await portfolio.position(symbol).waitForDisplayed();
    });
    await step("the coin's line opens the coin", async () => {
      await portfolio.position(symbol).click();
      await isOpen("the coin", coin);
    });
  });

  it("Wallet: Send and Swap, each with its cost first", async () => {
    expected(
      "Swap shows the coins to swap into, and its cost; Send shows the address box, its cost, and says what was sent and to whom",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const other = await step("sign up somebody to send to", () =>
      signUpCustomer("Sanity Receiver"),
    );
    const [checking] = (await accountsOf(customer)).accounts;
    await deposit(customer, checking.id, 20_000);
    const [symbol, into] = await coinSymbols(customer);
    await buyCoin(customer, symbol, 10_000);
    const held = Number(await heldQuantity(customer, symbol));
    const quantity = (held / 4).toFixed(6);
    fact("to send", `${quantity} ${symbol}`);
    const address = await addressOf(other, symbol);
    await signInOnPhone(customer, uniqueRunKey("mobile-sanity-wallet"));
    await openFromMore("wallet");
    await isOpen("Wallet", wallet);

    await step("Swap: into another coin, and what it gives", async () => {
      await choose("Swap", wallet.mode("swap"));
      await choose(symbol, wallet.coin(symbol));
      await choose(`into ${into}`, wallet.swapInto(into));
      await (await scrollTo(wallet.quantity)).setValue(quantity);
      await hideKeyboardIfShown();
      await (await scrollTo(wallet.preview)).click();
      await expect(await scrollTo(wallet.swapGives)).toBeDisplayed({
        message: "the cost says what the swap gives",
      });
    });
    await step("Send: the address box, and what it costs", async () => {
      await (await scrollTo(wallet.mode("send"), "up")).click();
      await (await scrollTo(wallet.address)).setValue(address);
      await (await scrollTo(wallet.quantity)).setValue(quantity);
      await hideKeyboardIfShown();
      await (await scrollTo(wallet.preview)).click();
      await expect(await scrollTo(wallet.sendTotal)).toBeDisplayed({
        message: "the cost says what will be taken in all",
      });
    });
    await step("Send now", async () => {
      await (await scrollTo(wallet.confirm)).click();
      await expect(await scrollTo(wallet.done)).toHaveText(
        expect.stringContaining(address),
        { message: "the app says what was sent, and to whom" },
      );
    });
  });
});
