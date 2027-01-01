// The app's Wallet screen, for the phone tests (WalletScreen in
// mobile/src/screens/CryptoScreens.tsx): addresses, sending and swapping.

export class WalletPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=wallet-page");
  }
  get loadProblem() {
    return $("id=wallet-error");
  }

  // One coin's address line.
  addressRow(symbol: string) {
    return $(`id=wallet-${symbol}`);
  }

  // Send or swap, which coin, into which coin, and the two boxes.
  mode(mode: string) {
    return $(`id=wallet-mode-${mode}`);
  }
  coin(symbol: string) {
    return $(`id=wallet-coin-${symbol}`);
  }
  swapInto(symbol: string) {
    return $(`id=wallet-to-${symbol}`);
  }
  get address() {
    return $("id=wallet-address");
  }
  get quantity() {
    return $("id=wallet-quantity");
  }

  // The cost, asked first: for a send and for a swap.
  get preview() {
    return $("id=wallet-preview");
  }
  get sendTotal() {
    return $("id=send-preview-total");
  }
  get sendFee() {
    return $("id=send-preview-fee");
  }
  get swapGives() {
    return $("id=swap-preview-to");
  }

  // Send now or Swap now, what is wrong, and what was done.
  get confirm() {
    return $("id=wallet-confirm");
  }
  get problem() {
    return $("id=wallet-problem");
  }
  get done() {
    return $("id=wallet-done");
  }

  // The history, with nothing in it yet.
  get noHistory() {
    return $("id=wallet-history-empty");
  }
}
