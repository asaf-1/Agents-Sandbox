// The app's Trade screen, for the phone tests (TradeScreen in
// mobile/src/screens/CryptoScreens.tsx): buying or selling one coin.

export class TradePage {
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

  // Buy or sell, and from or into which account.
  side(side: string) {
    return $(`id=trade-side-${side}`);
  }
  account(accountId: string) {
    return $(`id=trade-account-${accountId}`);
  }

  // The held price's other lines.
  get quotePrice() {
    return $("id=trade-quote-price");
  }
  get quoteFee() {
    return $("id=trade-quote-fee");
  }
  get quoteNet() {
    return $("id=trade-quote-net");
  }

  // Why the accounts didn't load, when they didn't.
  get loadProblem() {
    return $("id=trade-load-error");
  }
}
