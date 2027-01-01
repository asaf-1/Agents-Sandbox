// One coin's screen in the app, for the phone tests (CoinScreen in
// mobile/src/screens/CryptoScreens.tsx).

export class CoinPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=coin-page");
  }
  get problem() {
    return $("id=coin-error");
  }

  // The price, its change, the time it covers (1h, 24h, 7d, 30d), the chart, the
  // highest and the lowest.
  get price() {
    return $("id=coin-price");
  }
  get change() {
    return $("id=coin-change");
  }
  range(range: string) {
    return $(`id=coin-range-${range}`);
  }
  get chart() {
    return $("id=coin-chart");
  }
  get high() {
    return $("id=coin-high");
  }
  get low() {
    return $("id=coin-low");
  }

  // Buy and Sell, which open Trade.
  get buy() {
    return $("id=coin-buy");
  }
  get sell() {
    return $("id=coin-sell");
  }
}
