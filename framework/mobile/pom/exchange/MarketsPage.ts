// The app's Markets screen, for the phone tests (MarketsScreen in
// mobile/src/screens/CryptoScreens.tsx): every coin's price.

export class MarketsPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=markets-page");
  }
  get problem() {
    return $("id=markets-error");
  }

  // One coin's line, its price, and its change over 24 hours.
  coinLine(symbol: string) {
    return $(`id=market-row-${symbol}`);
  }
  price(symbol: string) {
    return $(`id=market-price-${symbol}`);
  }
  change(symbol: string) {
    return $(`id=market-change-${symbol}`);
  }
}
