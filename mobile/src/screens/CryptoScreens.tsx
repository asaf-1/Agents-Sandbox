// Crypto: the market (every coin's price and 24-hour change), one coin (its
// price chart over a range, Buy and Sell), a trade (the bank's price, held
// for a short time, then confirm), the portfolio (what is held, its value and
// gain or loss, the trades made) and the wallet (each coin's address, send
// and swap, each previewed first). testIDs as on the website's pages
// (web/src/pages/MarketsPage.tsx, CoinPage.tsx, PortfolioPage.tsx,
// WalletPage.tsx).

// React's state and effects, the phone's parts, drawing, navigation, icons.
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Polyline } from "react-native-svg";
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Bitcoin,
  CircleDollarSign,
  Gem,
  Hexagon,
  Link2,
  Orbit,
  Repeat2,
  ShoppingBag,
  Sparkles,
  Sun,
  Tag,
  Triangle,
  type LucideIcon,
} from "lucide-react-native";
// The bank's calls, the loader, money and coins, the shared parts, the look.
import { BankError, listAccounts } from "../api";
import {
  RANGES,
  getCoin,
  getMarket,
  getPortfolio,
  getWallet,
  listTrades,
  makeTrade,
  previewSend,
  previewSwap,
  priceTrade,
  sendCoin,
  swapCoin,
  type Range,
  type SendPreview,
  type SwapPreview,
  type TradeQuote,
  type TradeSide,
} from "../cryptoApi";
import { useLoad } from "../useLoad";
import {
  ATOMS_PER_COIN,
  coins,
  money,
  parseAmount,
  percent,
  price,
  shortDay,
  signed,
} from "../money";
import {
  Button,
  Choice,
  Empty,
  ErrorText,
  Field,
  Header,
  Line,
  Loading,
  Row,
  Screen,
  Section,
  Segments,
  text,
} from "../components/ui";
import { ACCOUNT_ICONS } from "./HomeScreen";
import { colors, fonts } from "../theme";
import type { MoreStack } from "../navigation";

// The navigation every crypto screen uses.
type MoreNav = NativeStackNavigationProp<MoreStack>;

// One icon per coin, the same as the website's (web/src/components/CoinMark.tsx);
// a coin added later gets the plain dollar icon.
const COIN_ICONS: Record<string, LucideIcon> = {
  BTC: Bitcoin,
  ETH: Gem,
  SOL: Sun,
  ADA: Hexagon,
  AVAX: Triangle,
  LINK: Link2,
  DOT: Orbit,
  PLAY: Sparkles,
};
function coinIcon(symbol: string): LucideIcon {
  return COIN_ICONS[symbol.toUpperCase()] ?? CircleDollarSign;
}

// A change in green or red.
function Change({
  basisPoints,
  testID,
}: {
  basisPoints: number;
  testID?: string;
}) {
  return (
    <Text
      testID={testID}
      style={[
        styles.change,
        { color: basisPoints >= 0 ? colors.up : colors.down },
      ]}
    >
      {percent(basisPoints)}
    </Text>
  );
}

// --- The market -------------------------------------------------------------------------

export function MarketsScreen() {
  const navigation = useNavigation<MoreNav>();
  const { data, error, refreshing, pull } = useLoad(getMarket);
  return (
    <Screen
      testID="markets-page"
      header={<Header title="Markets" onBack={() => navigation.goBack()} />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="markets-error" message={error} />
      {!data ? (
        <Loading testID="markets-loading" />
      ) : (
        data.coins.map((c) => (
          <Row
            key={c.symbol}
            testID={`market-row-${c.symbol}`}
            icon={coinIcon(c.symbol)}
            title={c.name}
            subtitle={c.symbol}
            chevron
            onPress={() => navigation.navigate("Coin", { symbol: c.symbol })}
            right={
              <View style={styles.right}>
                <Text style={styles.price} testID={`market-price-${c.symbol}`}>
                  {price(c.priceMicros)}
                </Text>
                <Change
                  basisPoints={c.changeBasisPoints}
                  testID={`market-change-${c.symbol}`}
                />
              </View>
            }
          />
        ))
      )}
    </Screen>
  );
}

// --- One coin -------------------------------------------------------------------------------

// The price over the range as a line, drawn at the measured width.
function Chart({ points }: { points: number[] }) {
  const [width, setWidth] = useState(0);
  const height = 160;
  const low = Math.min(...points);
  const high = Math.max(...points);
  const span = high - low || 1;
  const line = points
    .map(
      (p, i) =>
        `${(i / Math.max(1, points.length - 1)) * width},${height - ((p - low) / span) * height}`,
    )
    .join(" ");
  const rising = points[points.length - 1] >= points[0];
  return (
    <View
      style={styles.chart}
      testID="coin-chart"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      accessible
      accessibilityLabel={`Price chart, ${rising ? "rising" : "falling"} over the range`}
    >
      {width > 0 ? (
        <Svg width={width} height={height}>
          <Polyline
            points={line}
            fill="none"
            stroke={rising ? colors.up : colors.down}
            strokeWidth={2}
          />
        </Svg>
      ) : null}
    </View>
  );
}

export function CoinScreen() {
  const navigation = useNavigation<MoreNav>();
  const { symbol } = useRoute<RouteProp<MoreStack, "Coin">>().params;
  const [range, setRange] = useState<Range>("24h");
  const { data, error, refreshing, pull, reload } = useLoad(() =>
    getCoin(symbol, range),
  );
  // A new range: ask the bank again once the screen has it.
  useEffect(() => {
    void reload();
  }, [range, reload]);

  return (
    <Screen
      testID="coin-page"
      header={
        <Header
          title={data?.name ?? symbol}
          onBack={() => navigation.goBack()}
        />
      }
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="coin-error" message={error} />
      {!data ? (
        <Loading testID="coin-loading" />
      ) : (
        <>
          <Text style={text.big} testID="coin-price">
            {price(data.priceMicros)}
          </Text>
          <Change
            basisPoints={data.rangeChangeBasisPoints}
            testID="coin-change"
          />
          <Segments
            testID="coin-range"
            value={range}
            onChange={setRange}
            options={RANGES.map((r) => ({ value: r, label: r }))}
          />
          <Chart points={data.series.map((p) => p.priceMicros)} />
          <Line
            label="High"
            value={price(data.highMicros)}
            testID="coin-high"
          />
          <Line label="Low" value={price(data.lowMicros)} testID="coin-low" />
          <View style={styles.twoButtons}>
            <View style={styles.grow}>
              <Button
                testID="coin-buy"
                title="Buy"
                icon={ShoppingBag}
                onPress={() =>
                  navigation.navigate("Trade", { symbol, side: "buy" })
                }
              />
            </View>
            <View style={styles.grow}>
              <Button
                testID="coin-sell"
                title="Sell"
                kind="ghost"
                icon={Tag}
                onPress={() =>
                  navigation.navigate("Trade", { symbol, side: "sell" })
                }
              />
            </View>
          </View>
        </>
      )}
    </Screen>
  );
}

// --- A trade -------------------------------------------------------------------------------

export function TradeScreen() {
  const navigation = useNavigation<MoreNav>();
  const { symbol, side: startSide } =
    useRoute<RouteProp<MoreStack, "Trade">>().params;
  const { data, error, reload } = useLoad(async () => {
    const [accounts, portfolio] = await Promise.all([
      listAccounts(),
      getPortfolio(),
    ]);
    return {
      accounts: accounts.accounts,
      held: portfolio.positions.find((p) => p.symbol === symbol),
    };
  });
  // Buy or sell, how much, which account, the bank's price, and the result.
  const [side, setSide] = useState<TradeSide>(startSide);
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState<string>();
  const [quote, setQuote] = useState<TradeQuote | null>(null);
  const [left, setLeft] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const account =
    data?.accounts.find((a) => a.id === accountId) ?? data?.accounts[0];

  // The price is held for a short time; count it down, and drop it at zero.
  useEffect(() => {
    if (!quote) return;
    setLeft(quote.expiresInSeconds);
    const timer = setInterval(() => {
      setLeft((s) => {
        if (s <= 1) {
          clearInterval(timer);
          setQuote(null);
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [quote]);

  // Ask the bank for a price: money to spend when buying, coins when selling.
  async function getPrice() {
    setProblem(null);
    setDone(null);
    try {
      if (side === "buy") {
        const cents = parseAmount(amount);
        if (cents === null || cents <= 0)
          throw new Error("Enter how much to spend, like 100.");
        setQuote(await priceTrade({ symbol, side, spendCents: cents }));
      } else {
        const qty = Number(amount);
        if (!(qty > 0))
          throw new Error("Enter how many coins to sell, like 0.01.");
        setQuote(
          await priceTrade({
            symbol,
            side,
            quantityAtoms: Math.round(qty * ATOMS_PER_COIN),
          }),
        );
      }
    } catch (caught) {
      setProblem(caught instanceof Error ? caught.message : String(caught));
    }
  }

  // Make the trade the price was for.
  async function confirm() {
    if (!quote || !account) return;
    setBusy(true);
    setProblem(null);
    try {
      const result = await makeTrade({
        quoteId: quote.id,
        accountId: account.id,
      });
      setDone(
        `${side === "buy" ? "Bought" : "Sold"} ${result.trade.quantity} ${symbol}. ${account.name} now has ${money(result.balanceAfterCents)}.`,
      );
      setQuote(null);
      setAmount("");
      // The coins held and the account's balance changed: show the new ones.
      await reload();
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      testID="trade-page"
      header={
        <Header title={`Trade ${symbol}`} onBack={() => navigation.goBack()} />
      }
    >
      <ErrorText testID="trade-load-error" message={error} />
      {!data ? (
        <Loading testID="trade-loading" />
      ) : (
        <>
          <Segments
            testID="trade-side"
            value={side}
            onChange={(s) => {
              setSide(s);
              setQuote(null);
            }}
            options={[
              { value: "buy", label: "Buy" },
              { value: "sell", label: "Sell" },
            ]}
          />
          <Text style={text.small} testID="trade-held">
            You hold{" "}
            {data.held ? `${data.held.quantity} ${symbol}` : `no ${symbol}`}.
          </Text>
          <Field
            testID="trade-amount"
            label={side === "buy" ? "Money to spend" : `${symbol} to sell`}
            value={amount}
            onChangeText={(v) => {
              // A new amount needs a new price; the same text again does not.
              if (v === amount) return;
              setAmount(v);
              setQuote(null);
            }}
            keyboardType="decimal-pad"
            placeholder={side === "buy" ? "100" : "0.01"}
          />
          <Text style={styles.label}>
            {side === "buy" ? "Pay from" : "Paid into"}
          </Text>
          {data.accounts.map((a) => (
            <Choice
              key={a.id}
              testID={`trade-account-${a.id}`}
              chosen={a.id === account?.id}
              icon={ACCOUNT_ICONS[a.kind]}
              title={a.name}
              subtitle={`${money(a.balanceCents)} available`}
              onPress={() => setAccountId(a.id)}
            />
          ))}

          {/* The bank's price, held for a few seconds, then Confirm. */}
          {quote ? (
            <>
              <Section>{`The bank's price, held ${left} s`}</Section>
              <Line
                label="Price"
                value={price(quote.priceMicros)}
                testID="trade-quote-price"
              />
              <Line
                label="Coins"
                value={`${coins(quote.filledAtoms)} ${symbol}`}
                testID="trade-quote-coins"
              />
              <Line
                label="Fee"
                value={money(quote.feeCents)}
                testID="trade-quote-fee"
              />
              <Line
                label={side === "buy" ? "You pay" : "You get"}
                value={money(quote.netCents)}
                testID="trade-quote-net"
              />
              <Button
                testID="trade-confirm"
                title={side === "buy" ? "Buy now" : "Sell now"}
                busy={busy}
                onPress={confirm}
              />
            </>
          ) : (
            <Button
              testID="trade-quote"
              title="Get a price"
              kind="ghost"
              onPress={getPrice}
            />
          )}
          <ErrorText testID="trade-error" message={problem} />
          {done ? (
            <Text style={styles.ok} testID="trade-done">
              {done}
            </Text>
          ) : null}
        </>
      )}
    </Screen>
  );
}

// --- The portfolio --------------------------------------------------------------------------

export function PortfolioScreen() {
  const navigation = useNavigation<MoreNav>();
  const { data, error, refreshing, pull } = useLoad(async () => {
    const [portfolio, trades] = await Promise.all([
      getPortfolio(),
      listTrades(),
    ]);
    return { ...portfolio, trades: trades.trades.slice(0, 10) };
  });
  return (
    <Screen
      testID="portfolio-page"
      header={<Header title="Portfolio" onBack={() => navigation.goBack()} />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="portfolio-error" message={error} />
      {!data ? (
        <Loading testID="portfolio-loading" />
      ) : (
        <>
          <Text style={text.lead}>Worth now</Text>
          <Text style={text.big} testID="portfolio-value">
            {money(data.valueCents)}
          </Text>
          <Line
            label="Paid for it"
            value={money(data.costCents)}
            testID="portfolio-cost"
          />
          <Line
            label="Gain or loss, held"
            value={signed(data.unrealisedCents)}
            testID="portfolio-unrealised"
          />
          <Line
            label="Gain or loss, sold"
            value={signed(data.realisedCents)}
            testID="portfolio-realised"
          />

          <Section>What you hold</Section>
          {data.positions.length === 0 ? (
            <Empty
              testID="portfolio-empty"
              icon={Bitcoin}
              title="No coins yet"
              text="Buy one in Markets."
            >
              <Button
                testID="portfolio-to-markets"
                title="Open Markets"
                kind="ghost"
                onPress={() => navigation.navigate("Markets")}
              />
            </Empty>
          ) : (
            data.positions.map((p) => (
              <Row
                key={p.symbol}
                testID={`position-${p.symbol}`}
                icon={coinIcon(p.symbol)}
                title={p.name}
                subtitle={`${p.quantity} ${p.symbol}`}
                chevron
                onPress={() =>
                  navigation.navigate("Coin", { symbol: p.symbol })
                }
                right={
                  <View style={styles.right}>
                    <Text style={styles.price}>{money(p.valueCents)}</Text>
                    <Change basisPoints={p.unrealisedBasisPoints} />
                  </View>
                }
              />
            ))
          )}

          <Section>Recent trades</Section>
          {data.trades.length === 0 ? (
            <Text style={text.small} testID="trades-empty">
              No trades yet.
            </Text>
          ) : (
            data.trades.map((t) => (
              <Row
                key={t.id}
                testID={`trade-row-${t.id}`}
                icon={t.side === "buy" ? ShoppingBag : Tag}
                title={`${t.side === "buy" ? "Bought" : "Sold"} ${t.quantity} ${t.symbol}`}
                subtitle={shortDay(t.createdAt)}
                right={<Text style={styles.price}>{money(t.netCents)}</Text>}
              />
            ))
          )}
        </>
      )}
    </Screen>
  );
}

// --- The wallet ---------------------------------------------------------------------------

export function WalletScreen() {
  const navigation = useNavigation<MoreNav>();
  const { data, error, refreshing, pull, reload } = useLoad(async () => {
    const [wallet, portfolio] = await Promise.all([
      getWallet(),
      getPortfolio(),
    ]);
    return { ...wallet, held: portfolio.positions };
  });
  // Send or swap, which coin, how much, where to, and each one's preview.
  const [mode, setMode] = useState<"send" | "swap">("send");
  const [symbol, setSymbol] = useState<string>();
  const [toSymbol, setToSymbol] = useState<string>();
  const [quantity, setQuantity] = useState("");
  const [address, setAddress] = useState("");
  const [sendPreview, setSendPreview] = useState<SendPreview | null>(null);
  const [swapPreview, setSwapPreview] = useState<SwapPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  const coin = symbol ?? data?.wallets[0]?.symbol;
  const target =
    toSymbol ?? data?.wallets.find((w) => w.symbol !== coin)?.symbol;
  const heldOf = (s?: string) =>
    data?.held.find((p) => p.symbol === s)?.quantity ?? "0";

  // Clear the previews when anything changes.
  function reset() {
    setSendPreview(null);
    setSwapPreview(null);
    setDone(null);
  }

  // Ask the bank what it would cost.
  async function preview() {
    setProblem(null);
    try {
      if (!coin || !(Number(quantity) > 0))
        throw new Error("Enter how many coins, like 0.01.");
      if (mode === "send") {
        if (!address.trim()) throw new Error("Enter the address to send to.");
        setSendPreview(await previewSend({ symbol: coin, quantity }));
      } else {
        if (!target || target === coin)
          throw new Error("Pick a different coin to swap into.");
        setSwapPreview(
          await previewSwap({ fromSymbol: coin, toSymbol: target, quantity }),
        );
      }
    } catch (caught) {
      setProblem(caught instanceof Error ? caught.message : String(caught));
    }
  }

  // Send or swap for real.
  async function confirm() {
    if (!coin) return;
    setBusy(true);
    setProblem(null);
    try {
      if (mode === "send") {
        const sent = await sendCoin({
          symbol: coin,
          toAddress: address.trim(),
          quantity,
        });
        setDone(`Sent ${sent.quantity} ${coin} to ${sent.toAddress}.`);
      } else if (target) {
        const swapped = await swapCoin({
          fromSymbol: coin,
          toSymbol: target,
          quantity,
        });
        setDone(
          `Swapped ${swapped.fromQuantity} ${coin} for ${swapped.toQuantity} ${target}.`,
        );
      }
      setQuantity("");
      setAddress("");
      setSendPreview(null);
      setSwapPreview(null);
      await reload();
    } catch (caught) {
      setProblem(caught instanceof BankError ? caught.message : String(caught));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen
      testID="wallet-page"
      header={<Header title="Wallet" onBack={() => navigation.goBack()} />}
      refreshing={refreshing}
      onRefresh={pull}
    >
      <ErrorText testID="wallet-error" message={error} />
      {!data ? (
        <Loading testID="wallet-loading" />
      ) : (
        <>
          {/* Each coin's address, and how much of it is held. */}
          <Section>Your addresses</Section>
          {data.wallets.map((w) => (
            <Row
              key={w.symbol}
              testID={`wallet-${w.symbol}`}
              icon={coinIcon(w.symbol)}
              title={`${w.name} · ${heldOf(w.symbol)} ${w.symbol}`}
              subtitle={w.address}
              wrapSubtitle
            />
          ))}

          {/* Send or swap, previewed first. */}
          <Segments
            testID="wallet-mode"
            value={mode}
            onChange={(m) => {
              setMode(m);
              reset();
            }}
            options={[
              { value: "send", label: "Send" },
              { value: "swap", label: "Swap" },
            ]}
          />
          <Text style={styles.label}>
            {mode === "send" ? "Coin to send" : "Swap from"}
          </Text>
          {data.wallets.map((w) => (
            <Choice
              key={w.symbol}
              testID={`wallet-coin-${w.symbol}`}
              chosen={w.symbol === coin}
              title={w.symbol}
              subtitle={`${heldOf(w.symbol)} held`}
              onPress={() => {
                setSymbol(w.symbol);
                reset();
              }}
            />
          ))}
          {mode === "swap" ? (
            <>
              <Text style={styles.label}>Swap into</Text>
              {data.wallets
                .filter((w) => w.symbol !== coin)
                .map((w) => (
                  <Choice
                    key={w.symbol}
                    testID={`wallet-to-${w.symbol}`}
                    chosen={w.symbol === target}
                    title={w.symbol}
                    onPress={() => {
                      setToSymbol(w.symbol);
                      reset();
                    }}
                  />
                ))}
            </>
          ) : (
            <Field
              testID="wallet-address"
              label="Send to this address"
              value={address}
              onChangeText={(v) => {
                if (v === address) return;
                setAddress(v);
                reset();
              }}
              autoCapitalize="none"
              autoCorrect={false}
            />
          )}
          <Field
            testID="wallet-quantity"
            label="How many coins"
            value={quantity}
            onChangeText={(v) => {
              if (v === quantity) return;
              setQuantity(v);
              reset();
            }}
            keyboardType="decimal-pad"
            placeholder="0.01"
          />

          {sendPreview ? (
            <>
              <Line
                label="Sent"
                value={`${coins(sendPreview.quantityAtoms)} ${coin}`}
                testID="send-preview-quantity"
              />
              <Line
                label="Network fee"
                value={`${coins(sendPreview.feeAtoms)} ${coin} (${money(sendPreview.feeCents)})`}
                testID="send-preview-fee"
              />
              <Line
                label="Taken in all"
                value={`${coins(sendPreview.totalAtoms)} ${coin}`}
                testID="send-preview-total"
              />
            </>
          ) : null}
          {swapPreview ? (
            <>
              <Line
                label="You give"
                value={`${coins(swapPreview.fromAtoms)} ${coin}`}
                testID="swap-preview-from"
              />
              <Line
                label="You get"
                value={`${coins(swapPreview.toAtoms)} ${target}`}
                testID="swap-preview-to"
              />
              <Line
                label="Worth"
                value={money(swapPreview.valueCents)}
                testID="swap-preview-value"
              />
              <Line
                label="Fee"
                value={money(swapPreview.feeCents)}
                testID="swap-preview-fee"
              />
            </>
          ) : null}
          {sendPreview || swapPreview ? (
            <Button
              testID="wallet-confirm"
              title={mode === "send" ? "Send now" : "Swap now"}
              icon={mode === "send" ? ArrowUpRight : Repeat2}
              busy={busy}
              onPress={confirm}
            />
          ) : (
            <Button
              testID="wallet-preview"
              title="See the cost first"
              kind="ghost"
              onPress={preview}
            />
          )}
          <ErrorText testID="wallet-problem" message={problem} />
          {done ? (
            <Text style={styles.ok} testID="wallet-done">
              {done}
            </Text>
          ) : null}

          {/* What was sent, received and swapped. */}
          <Section>History</Section>
          {data.sends.length + data.swaps.length === 0 ? (
            <Text style={text.small} testID="wallet-history-empty">
              Nothing sent or swapped yet.
            </Text>
          ) : (
            <>
              {data.sends.map((s) => (
                <Row
                  key={s.id}
                  testID={`wallet-send-${s.id}`}
                  icon={s.direction === "in" ? ArrowDownLeft : ArrowUpRight}
                  title={`${s.direction === "in" ? "Received" : "Sent"} ${s.quantity} ${s.symbol}`}
                  subtitle={`${s.toAddress} · ${shortDay(s.createdAt)}`}
                />
              ))}
              {data.swaps.map((s) => (
                <Row
                  key={s.id}
                  testID={`wallet-swap-${s.id}`}
                  icon={Repeat2}
                  title={`${s.fromQuantity} ${s.fromSymbol} → ${s.toQuantity} ${s.toSymbol}`}
                  subtitle={shortDay(s.createdAt)}
                />
              ))}
            </>
          )}
        </>
      )}
    </Screen>
  );
}

// Prices on the right, the chart, the two buttons, labels and good news.
const styles = StyleSheet.create({
  right: { alignItems: "flex-end" },
  price: { color: colors.text, fontFamily: fonts.semibold, fontSize: 15 },
  change: { fontFamily: fonts.medium, fontSize: 13, marginTop: 2 },
  chart: { height: 160, marginTop: 10, marginBottom: 6 },
  twoButtons: { flexDirection: "row", gap: 10 },
  grow: { flex: 1 },
  label: {
    color: colors.text2,
    fontFamily: fonts.medium,
    fontSize: 13,
    marginTop: 14,
  },
  ok: {
    color: colors.up,
    fontFamily: fonts.medium,
    fontSize: 14,
    marginTop: 12,
  },
});
