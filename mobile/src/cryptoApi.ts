// The app's calls for crypto: the market, one coin, buying and selling
// (a price first, then the trade), the portfolio, and the wallet (send and
// swap, each previewed first). The same addresses the website uses
// (web/src/marketApi.ts, web/src/tradingApi.ts).

// The shared call helper.
import { request } from "./api";

// One coin's price now, and its change over 24 hours.
export interface MarketCoin {
  symbol: string;
  name: string;
  priceMicros: number;
  changeMicros: number;
  changeBasisPoints: number;
  spark: number[];
}

// The chart's ranges.
export const RANGES = ["1h", "24h", "7d", "30d"] as const;
export type Range = (typeof RANGES)[number];

// One coin over a range, with its price points.
export interface CoinDetail {
  symbol: string;
  name: string;
  priceMicros: number;
  range: Range;
  rangeChangeBasisPoints: number;
  highMicros: number;
  lowMicros: number;
  series: { at: string; priceMicros: number }[];
}

// Buy or sell.
export type TradeSide = "buy" | "sell";

// A price held for a short time: what the trade costs or brings.
export interface TradeQuote {
  id: string;
  symbol: string;
  side: TradeSide;
  priceMicros: number;
  grossCents: number;
  feeCents: number;
  netCents: number;
  filledAtoms: number;
  expiresInSeconds: number;
}

// One coin held.
export interface Position {
  symbol: string;
  name: string;
  quantity: string;
  quantityAtoms: number;
  valueCents: number;
  costCents: number;
  unrealisedCents: number;
  unrealisedBasisPoints: number;
}

// Everything held, and what it is worth.
export interface Portfolio {
  positions: Position[];
  valueCents: number;
  costCents: number;
  unrealisedCents: number;
  realisedCents: number;
}

// A trade made.
export interface Trade {
  id: string;
  symbol: string;
  side: TradeSide;
  quantity: string;
  netCents: number;
  createdAt: string;
}

// A wallet: a coin and its address.
export interface Wallet {
  symbol: string;
  name: string;
  address: string;
}

// A coin sent or received, and a swap made.
export interface WalletSend {
  id: string;
  symbol: string;
  direction: "in" | "out";
  toAddress: string;
  quantity: string;
  createdAt: string;
}
export interface WalletSwap {
  id: string;
  fromSymbol: string;
  toSymbol: string;
  fromQuantity: string;
  toQuantity: string;
  createdAt: string;
}

// What a send or a swap would cost.
export interface SendPreview {
  quantityAtoms: number;
  feeAtoms: number;
  totalAtoms: number;
  feeCents: number;
}
export interface SwapPreview {
  fromAtoms: number;
  toAtoms: number;
  valueCents: number;
  feeCents: number;
}

// Every coin's price now.
export function getMarket(): Promise<{ coins: MarketCoin[] }> {
  return request("/api/bank/market");
}

// One coin over a range.
export function getCoin(symbol: string, range: Range): Promise<CoinDetail> {
  return request(
    `/api/bank/market/${encodeURIComponent(symbol)}?range=${range}`,
  );
}

// A price to buy for an amount of money, or to sell a number of atoms.
export function priceTrade(input: {
  symbol: string;
  side: TradeSide;
  spendCents?: number;
  quantityAtoms?: number;
}): Promise<TradeQuote> {
  return request("/api/bank/trades/quote", "POST", input);
}

// Make the trade the price was for, from or into one account.
export function makeTrade(input: {
  quoteId: string;
  accountId: string;
}): Promise<{ trade: Trade; balanceAfterCents: number }> {
  return request("/api/bank/trades", "POST", input);
}

// The portfolio.
export function getPortfolio(): Promise<Portfolio> {
  return request("/api/bank/portfolio");
}

// The trades made.
export function listTrades(): Promise<{ trades: Trade[] }> {
  return request("/api/bank/trades");
}

// The wallets, and the sends and swaps made.
export function getWallet(): Promise<{
  wallets: Wallet[];
  sends: WalletSend[];
  swaps: WalletSwap[];
}> {
  return request("/api/bank/wallet");
}

// What sending a quantity would cost; then send it.
export function previewSend(input: {
  symbol: string;
  quantity: string;
}): Promise<SendPreview> {
  return request("/api/bank/wallet/send/preview", "POST", input);
}
export function sendCoin(input: {
  symbol: string;
  toAddress: string;
  quantity: string;
  memo?: string;
}): Promise<WalletSend> {
  return request("/api/bank/wallet/send", "POST", input);
}

// What swapping a quantity would give; then swap it.
export function previewSwap(input: {
  fromSymbol: string;
  toSymbol: string;
  quantity: string;
}): Promise<SwapPreview> {
  return request("/api/bank/wallet/swap/preview", "POST", input);
}
export function swapCoin(input: {
  fromSymbol: string;
  toSymbol: string;
  quantity: string;
}): Promise<WalletSwap> {
  return request("/api/bank/wallet/swap", "POST", input);
}
