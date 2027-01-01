// The Wallet screen (/app/wallet).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class WalletPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // Send.
  readonly send: Locator;

  // The coin, with how much they hold.
  readonly sendSymbolSelect: Locator;

  // The address, with its error.
  readonly sendToInput: Locator;
  readonly sendToError: Locator;

  // The amount, with its error.
  readonly sendAmountInput: Locator;
  readonly sendAmountError: Locator;

  // An optional memo.
  readonly sendMemoInput: Locator;

  // The preview.
  readonly sendPreview: Locator;

  // What the server read the typed amount as.
  readonly sendAmountParsed: Locator;
  readonly sendFee: Locator;
  readonly sendTotal: Locator;

  // Any other reason the bank gave.
  readonly sendError: Locator;

  // Check the address first.
  readonly sendConfirmButton: Locator;
  readonly sendCheckButton: Locator;

  // What was sent.
  readonly sendDone: Locator;

  // Swap.
  readonly swap: Locator;

  // The coin to swap from.
  readonly swapFromSelect: Locator;

  // The coin to swap into, with its error.
  readonly swapIntoSelect: Locator;
  readonly swapIntoError: Locator;

  // The amount, with its error.
  readonly swapAmountInput: Locator;
  readonly swapAmountError: Locator;

  // The preview.
  readonly swapPreview: Locator;
  readonly swapGets: Locator;
  readonly swapFee: Locator;

  // Any other reason the bank gave.
  readonly swapError: Locator;

  // See the price first.
  readonly swapConfirmButton: Locator;
  readonly swapCheckButton: Locator;

  // What was swapped.
  readonly swapDone: Locator;

  // Their addresses, one per coin.
  readonly addresses: Locator;

  // The history.
  readonly historyEmpty: Locator;
  readonly sendsTable: Locator;
  readonly swapsTable: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allSendLandeds: Locator;

  // Every address's line.
  readonly addressLines: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("wallet-page");
    this.send = page.getByTestId("wallet-send");
    this.sendSymbolSelect = page.getByTestId("send-symbol");
    this.sendToInput = page.getByTestId("send-to");
    this.sendToError = page.getByTestId("send-to-error");
    this.sendAmountInput = page.getByTestId("send-amount");
    this.sendAmountError = page.getByTestId("send-amount-error");
    this.sendMemoInput = page.getByTestId("send-memo");
    this.sendPreview = page.getByTestId("send-preview");
    this.sendAmountParsed = page.getByTestId("send-amount-parsed");
    this.sendFee = page.getByTestId("send-fee");
    this.sendTotal = page.getByTestId("send-total");
    this.sendError = page.getByTestId("send-error");
    this.sendConfirmButton = page.getByTestId("send-confirm");
    this.sendCheckButton = page.getByTestId("send-check");
    this.sendDone = page.getByTestId("send-done");
    this.swap = page.getByTestId("wallet-swap");
    this.swapFromSelect = page.getByTestId("swap-from");
    this.swapIntoSelect = page.getByTestId("swap-into");
    this.swapIntoError = page.getByTestId("swap-into-error");
    this.swapAmountInput = page.getByTestId("swap-amount");
    this.swapAmountError = page.getByTestId("swap-amount-error");
    this.swapPreview = page.getByTestId("swap-preview");
    this.swapGets = page.getByTestId("swap-gets");
    this.swapFee = page.getByTestId("swap-fee");
    this.swapError = page.getByTestId("swap-error");
    this.swapConfirmButton = page.getByTestId("swap-confirm");
    this.swapCheckButton = page.getByTestId("swap-check");
    this.swapDone = page.getByTestId("swap-done");
    this.addresses = page.getByTestId("wallet-addresses");
    this.historyEmpty = page.getByTestId("wallet-history-empty");
    this.sendsTable = page.getByTestId("sends-table");
    this.swapsTable = page.getByTestId("swaps-table");
    this.allSendLandeds = page.locator('[data-testid^="send-landed-"]');
    this.addressLines = this.addresses.locator("li");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/wallet${query}`);
  }

  // Their addresses, one per coin.
  address(symbol: string): Locator {
    return this.page.getByTestId(`wallet-address-${symbol}`);
  }

  // The history.
  sendRow(id: string): Locator {
    return this.page.getByTestId(`send-row-${id}`);
  }

  sendLanded(id: string): Locator {
    return this.page.getByTestId(`send-landed-${id}`);
  }

  swapRow(id: string): Locator {
    return this.page.getByTestId(`swap-row-${id}`);
  }
}
