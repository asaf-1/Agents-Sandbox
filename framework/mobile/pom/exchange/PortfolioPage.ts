// The app's Portfolio screen, for the phone tests (PortfolioScreen in
// mobile/src/screens/CryptoScreens.tsx): what the customer holds.

export class PortfolioPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=portfolio-page");
  }
  get problem() {
    return $("id=portfolio-error");
  }

  // What it is worth, what was paid, and the gain or loss, held and sold.
  get value() {
    return $("id=portfolio-value");
  }
  get cost() {
    return $("id=portfolio-cost");
  }
  get unrealised() {
    return $("id=portfolio-unrealised");
  }
  get realised() {
    return $("id=portfolio-realised");
  }

  // What is held: nothing yet with the way to Markets, or one coin's line.
  get empty() {
    return $("id=portfolio-empty");
  }
  get toMarkets() {
    return $("id=portfolio-to-markets");
  }
  position(symbol: string) {
    return $(`id=position-${symbol}`);
  }

  // The trades: none yet, or one line.
  get noTrades() {
    return $("id=trades-empty");
  }
  tradeRow(tradeId: string) {
    return $(`id=trade-row-${tradeId}`);
  }
}
