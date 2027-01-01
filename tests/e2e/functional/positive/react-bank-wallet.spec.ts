// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Signs up a fresh customer, and names a run key no other test has.
import {
  signUpCustomer,
  signUpWithCoin,
} from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { MarketsPage } from "../../../../framework/pom/exchange/MarketsPage";
import { PortfolioPage } from "../../../../framework/pom/exchange/PortfolioPage";
import { WalletPage } from "../../../../framework/pom/exchange/WalletPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// The wallet in the browser (phase 3c): addresses to receive at, a send form
// that checks the address before it moves anything, and a swap.
//
// Sending is two steps on purpose -- check the address, then send -- because
// an address typo is the thing this screen exists to catch.

test.describe("Sandbox Bank wallet (/app/wallet)", () => {
  // The wallet lists an address for each of the eight coins.
  test("the page shows an address for every coin", async ({ page }) => {
    expected(
      "heading Wallet; 8 addresses; BTC, ETH and PLAY in the pbx1 shape; an empty history",
    );
    const appShell = new AppShell(page);
    const walletPage = new WalletPage(page);
    await signUpCustomer(page.request, "Address Browser");
    await walletPage.goto();
    await expect(appShell.heading).toHaveText("Wallet");

    // Eight rows, and three of them checked for the address shape.
    const rows = walletPage.addressLines;
    await expect(rows).toHaveCount(8);
    for (const symbol of ["BTC", "ETH", "PLAY"]) {
      await expect(walletPage.address(symbol)).toHaveText(
        new RegExp(`^pbx1${symbol.toLowerCase()}[0-9A-HJKMNP-TV-Z]{13}$`),
      );
    }
    await expect(walletPage.historyEmpty).toBeVisible();
  });

  // Sending: check the address and see the fee and total, then send, and the
  // other customer has the coin.
  test("send: check the address, then send, and the coin arrives", async ({
    page,
    playwright,
    baseURL,
  }) => {
    expected(
      "the preview shows 0.001 BTC, a fee and a total in BTC; 'Sent 0.001 BTC' and a Sent row; the receiver holds 100000 atoms",
    );
    const walletPage = new WalletPage(page);
    // A sender with BTC, and a receiver's BTC address.
    await signUpWithCoin(page.request, "Browser Sender");
    const other = await playwright.request.newContext({ baseURL });
    const otherApi = new BankApi(other);
    await signUpCustomer(other, "Browser Receiver");
    const theirWallet = await (await otherApi.wallet.getWallet()).json();
    const theirAddress = theirWallet.wallets.find(
      (entry: { symbol: string }) => entry.symbol === "BTC",
    ).address;
    fact("to address", theirAddress);

    // Fill in the send form and check it.
    await walletPage.goto();
    await walletPage.sendToInput.fill(theirAddress);
    await walletPage.sendAmountInput.fill("0.001");
    await walletPage.sendMemoInput.fill("for coffee");
    await walletPage.sendCheckButton.click();

    // The fee, the parsed amount and the real total are all shown before
    // anything moves.
    await expect(walletPage.sendPreview).toBeVisible();
    await expect(walletPage.sendAmountParsed).toHaveText("0.001 BTC");
    await expect(walletPage.sendFee).toContainText("BTC");
    await expect(walletPage.sendTotal).toContainText("BTC");

    // Send it.
    await walletPage.sendConfirmButton.click();
    await expect(walletPage.sendDone).toContainText("Sent 0.001 BTC");
    await expect(walletPage.sendsTable).toContainText("Sent");

    // The receiver has it.
    const theirPortfolio = await (
      await otherApi.exchange.getPortfolio()
    ).json();
    expect(theirPortfolio.positions[0].quantityAtoms).toBe(100_000);
    await other.dispose();
  });

  // Swapping BTC for ETH shows what you'd get and the fee, then swaps.
  test("swap: see what you'd get, then swap", async ({ page }) => {
    expected(
      "the preview names ETH and a $ fee; 'Swapped' and an ETH row; the portfolio has an ETH position",
    );
    const portfolioPage = new PortfolioPage(page);
    const walletPage = new WalletPage(page);
    await signUpWithCoin(page.request, "Browser Swapper");
    await walletPage.goto();

    // 0.001 BTC into ETH, checked first.
    await walletPage.swapFromSelect.selectOption("BTC");
    await walletPage.swapIntoSelect.selectOption("ETH");
    await walletPage.swapAmountInput.fill("0.001");
    await walletPage.swapCheckButton.click();

    await expect(walletPage.swapPreview).toBeVisible();
    await expect(walletPage.swapGets).toContainText("ETH");
    await expect(walletPage.swapFee).toHaveText(/^\$\d/);

    // Swap it.
    await walletPage.swapConfirmButton.click();
    await expect(walletPage.swapDone).toContainText("Swapped");
    await expect(walletPage.swapsTable).toContainText("ETH");

    // The portfolio now holds both.
    await portfolioPage.goto();
    await expect(portfolioPage.position("ETH")).toBeVisible();
  });

  // The sidebar's Wallet link works.
  test("the wallet is reachable from the sidebar", async ({ page }) => {
    expected("the Wallet link opens a page headed Wallet");
    const appShell = new AppShell(page);
    const marketsPage = new MarketsPage(page);
    await signUpCustomer(page.request, "Wallet Nav");
    await marketsPage.goto();
    await appShell.walletLink.click();
    await expect(appShell.heading).toHaveText("Wallet");
  });
});
