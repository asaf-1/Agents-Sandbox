// The app's crypto screens, for the phone tests
// (mobile/src/screens/CryptoScreens.tsx): the markets list, a coin's page, and
// its trade screen.

export class TradeScreen {
  // The markets list, one coin's line, and the coin's page with Buy.
  get markets() {
    return $("id=markets-page");
  }
  coinLine(symbol: string) {
    return $(`id=market-row-${symbol}`);
  }
  get coinPage() {
    return $("id=coin-page");
  }
  get buy() {
    return $("id=coin-buy");
  }

  // The trade screen: what is held, the amount, Get price, the held price,
  // Confirm, and the bank's answer.
  get page() {
    return $("id=trade-page");
  }
  get held() {
    return $("id=trade-held");
  }
  get amount() {
    return $("id=trade-amount");
  }
  get getPrice() {
    return $("id=trade-quote");
  }
  get quoteCoins() {
    return $("id=trade-quote-coins");
  }
  get confirm() {
    return $("id=trade-confirm");
  }
  get done() {
    return $("id=trade-done");
  }
  get problem() {
    return $("id=trade-error");
  }
}
