// Smoke for the crypto screens of the bank's phone app: Markets, a coin, Trade,
// Portfolio and Wallet each open with every part in its place.
//
// Nothing is pressed but what opens the next screen: what the buttons do is in
// tests/mobile/sanity/exchange-sanity.spec.ts.

// The run key; scrolling; signing in; the bank's side; looking at a whole screen;
// the result block; the way to a screen; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import { scrollTo, type Part } from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import {
  accountsOf,
  buyCoin,
  coinSymbols,
  deposit,
  signUpCustomer,
} from "../../../framework/mobile/bankApi";
import { backTo, seeWhole } from "../../../framework/mobile/look";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import { openFromMore } from "../../../framework/mobile/steps";
import { CoinPage } from "../../../framework/mobile/pom/exchange/CoinPage";
import { MarketsPage } from "../../../framework/mobile/pom/exchange/MarketsPage";
import { MorePage } from "../../../framework/mobile/pom/shell/MorePage";
import { PortfolioPage } from "../../../framework/mobile/pom/exchange/PortfolioPage";
import { TradePage } from "../../../framework/mobile/pom/exchange/TradePage";
import { WalletPage } from "../../../framework/mobile/pom/exchange/WalletPage";

// The screens, found by their testIDs.
const markets = new MarketsPage();
const coin = new CoinPage();
const trade = new TradePage();
const portfolio = new PortfolioPage();
const wallet = new WalletPage();
const more = new MorePage();

describe("Smoke: crypto in the phone app", () => {
  it("Markets, a coin, Trade, Portfolio and Wallet show every part", async () => {
    expected(
      "Markets: every coin; a coin: its price, chart, ranges, Buy and Sell; Trade: the form; Portfolio: the coin held and its trade; Wallet: every address and the send form; no problem on any",
    );
    // A customer who holds the first coin.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking, savings] = (await accountsOf(customer)).accounts;
    await deposit(customer, checking.id, 20_000);
    const symbols = await coinSymbols(customer);
    const [symbol] = symbols;
    fact("coins", symbols);
    const tradeId = await buyCoin(customer, symbol, 10_000);

    await signInOnPhone(customer, uniqueRunKey("mobile-smoke-exchange"));
    await openFromMore("markets");
    await seeWhole("Markets", markets, markets.problem, [
      ["the first coin's price", markets.price(symbol)],
      ["its change", markets.change(symbol)],
      ...symbols.map((name): [string, Part] => [name, markets.coinLine(name)]),
    ]);

    await (await scrollTo(markets.coinLine(symbol), "up")).click();
    await seeWhole("The coin", coin, coin.problem, [
      ["its price", coin.price],
      ["its change", coin.change],
      ...["1h", "24h", "7d", "30d"].map((range): [string, Part] => [
        range,
        coin.range(range),
      ]),
      ["the chart", coin.chart],
      ["the highest", coin.high],
      ["the lowest", coin.low],
      ["Buy", coin.buy],
      ["Sell", coin.sell],
    ]);

    await coin.buy.click();
    await seeWhole("Trade", trade, trade.loadProblem, [
      ["Buy", trade.side("buy")],
      ["Sell", trade.side("sell")],
      ["what is held", trade.held],
      ["the amount box", trade.amount],
      ["Checking", trade.account(checking.id)],
      ["Savings", trade.account(savings.id)],
      ["Get a price", trade.getPrice],
    ]);
    await backTo("the coin", coin);
    await backTo("Markets", markets);
    await backTo("More", more);

    await openFromMore("portfolio");
    await seeWhole("Portfolio", portfolio, portfolio.problem, [
      ["what it is worth", portfolio.value],
      ["what was paid", portfolio.cost],
      ["the gain or loss held", portfolio.unrealised],
      ["the gain or loss sold", portfolio.realised],
      ["the coin held", portfolio.position(symbol)],
      ["its trade", portfolio.tradeRow(tradeId)],
    ]);
    await backTo("More", more);

    await openFromMore("wallet");
    await seeWhole("Wallet", wallet, wallet.loadProblem, [
      ...symbols.map((name): [string, Part] => [
        `the ${name} address`,
        wallet.addressRow(name),
      ]),
      ["Send", wallet.mode("send")],
      ["Swap", wallet.mode("swap")],
      ...symbols.map((name): [string, Part] => [
        `${name} to send`,
        wallet.coin(name),
      ]),
      ["the address box", wallet.address],
      ["the quantity box", wallet.quantity],
      ["See the cost first", wallet.preview],
      ["nothing sent yet", wallet.noHistory],
    ]);
  });
});
