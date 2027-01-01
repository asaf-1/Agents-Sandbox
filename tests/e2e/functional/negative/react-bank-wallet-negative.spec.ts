// The type of a browser page.
import { type Page } from "@playwright/test";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Signs up a fresh customer, and names a run key no other test has.
import {
  signUpWithCoin,
  uniqueRunKey,
} from "../../../../framework/helpers/bank";
// Arms a planted bug for one runKey.
import { armFlags } from "../../../../framework/helpers/flags";
import { SignInPrompt } from "../../../../framework/pom/shell/SignInPrompt";
import { WalletPage } from "../../../../framework/pom/exchange/WalletPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// The refusals of react-bank-wallet.spec.ts: one type of test per file.

// The wallet in the browser (phase 3c): addresses to receive at, a send form
// that checks the address before it moves anything, and a swap.
//
// Sending is two steps on purpose -- check the address, then send -- because
// an address typo is the thing this screen exists to catch.

// The signed-in customer's receiving address for one coin.
async function addressOf(page: Page, symbol: string): Promise<string> {
  const bankApi = new BankApi(page.request);
  const wallet = await (await bankApi.wallet.getWallet()).json();
  return wallet.wallets.find(
    (entry: { symbol: string }) => entry.symbol === symbol,
  ).address;
}

test.describe("Sandbox Bank wallet (/app/wallet)", () => {
  // Signed out, the wallet asks to sign in and has no send form.
  test("a signed-out visitor is asked to log in", async ({ page }) => {
    expected("the sign-in prompt, and no send form");
    const signInPrompt = new SignInPrompt(page);
    const walletPage = new WalletPage(page);
    await walletPage.goto();
    await expect(signInPrompt.prompt).toBeVisible();
    await expect(walletPage.send).toHaveCount(0);
  });

  // An address with one wrong character is refused when sending, and nothing goes.
  test("a mistyped address is caught at the check step", async ({ page }) => {
    expected(
      "on send, a send-to error mentioning the check, and no 'done' message",
    );
    const walletPage = new WalletPage(page);
    // A customer with BTC, and their own address with one character changed.
    await signUpWithCoin(page.request, "Typo Sender");
    const mine = await addressOf(page, "BTC");
    const typo =
      mine.slice(0, -4) + (mine.at(-4) === "X" ? "Y" : "X") + mine.slice(-3);
    fact("typo", typo);

    await walletPage.goto();
    await walletPage.sendToInput.fill(typo);
    await walletPage.sendAmountInput.fill("0.001");
    await walletPage.sendCheckButton.click();

    // Checking only previews the fee; the address is proved when sending.
    await walletPage.sendConfirmButton.click();
    await expect(walletPage.sendToError).toContainText("check");
    await expect(walletPage.sendDone).toHaveCount(0);
  });

  // Nine decimal places are refused.
  test("an amount with too many decimals is refused", async ({ page }) => {
    expected("an amount error for 0.123456789");
    const walletPage = new WalletPage(page);
    await signUpWithCoin(page.request, "Precise Sender");
    await walletPage.goto();
    await walletPage.sendAmountInput.fill("0.123456789");
    await walletPage.sendCheckButton.click();
    await expect(walletPage.sendAmountError).toBeVisible();
  });

  // BTC into BTC is refused on the form.
  test("swapping a coin into itself is refused", async ({ page }) => {
    expected("a swap-into error saying 'different'");
    const walletPage = new WalletPage(page);
    await signUpWithCoin(page.request, "Circular Swapper");
    await walletPage.goto();
    await walletPage.swapFromSelect.selectOption("BTC");
    await walletPage.swapIntoSelect.selectOption("BTC");
    await walletPage.swapAmountInput.fill("0.001");
    await walletPage.swapCheckButton.click();
    await expect(walletPage.swapIntoError).toContainText("different");
  });

  // With the bug armed, a send to a made-up address says it was sent, and
  // the history shows it never arrived.
  test("REPORT bankBadAddress: the page says it was sent, and it landed nowhere", async ({
    page,
  }) => {
    expected(
      "with bankBadAddress armed: 'no wallet holds that address' after sending, and Landed reads No",
    );
    const walletPage = new WalletPage(page);
    // Arm the bug, and a customer with BTC.
    const runKey = uniqueRunKey("wallet-bad");
    fact("runKey", runKey);
    await armFlags(page.request, runKey, { bankBadAddress: true });
    await signUpWithCoin(page.request, "Losing Sender");

    // Send 0.001 BTC to an address nobody has.
    await walletPage.goto(`?runKey=${runKey}`);
    await walletPage.sendToInput.fill("pbx1btcZZZZZZZZZZZZZ");
    await walletPage.sendAmountInput.fill("0.001");
    await walletPage.sendCheckButton.click();
    await walletPage.sendConfirmButton.click();

    // It reports success, and the history admits nobody received it.
    await expect(walletPage.sendDone).toContainText(
      "no wallet holds that address",
    );
    const landed = walletPage.allSendLandeds.first();
    await expect(landed).toHaveText("No");
  });

  // With the bug armed, 0.29 typed comes back as 0.28999999.
  test("REPORT bankCryptoFloat: the amount sent is a hair under what was typed", async ({
    page,
  }) => {
    expected("with bankCryptoFloat armed: 0.29 reads back as 0.28999999 BTC");
    const walletPage = new WalletPage(page);
    // Arm the bug, and a customer with BTC.
    const runKey = uniqueRunKey("wallet-float");
    fact("runKey", runKey);
    await armFlags(page.request, runKey, { bankCryptoFloat: true });
    await signUpWithCoin(page.request, "Floating Sender");

    // Type 0.29 and check it.
    await walletPage.goto(`?runKey=${runKey}`);
    await walletPage.sendAmountInput.fill("0.29");
    await walletPage.sendCheckButton.click();

    // Typed 0.29; the amount the server read back is a hair under it.
    await expect(walletPage.sendAmountParsed).toHaveText("0.28999999 BTC");
  });

  // The same refused swap twice: clean, the page says why; with the bug armed,
  // it says nothing.
  test("REPORT bankWalletSilentRefusal: a refused swap shows no reason", async ({
    page,
  }) => {
    expected(
      "a swap of 10 BTC, far more than is held: clean, 'There isn't enough to cover that.'; with bankWalletSilentRefusal armed, the bank still answers 409 and the page shows no reason and no 'Swapped'",
    );
    const walletPage = new WalletPage(page);
    // Arm the bug, and a customer with BTC.
    const runKey = uniqueRunKey("wallet-silent");
    fact("runKey", runKey);
    await armFlags(page.request, runKey, { bankWalletSilentRefusal: true });
    await signUpWithCoin(page.request, "Puzzled Swapper");

    // Asks for the swap, and waits until the bank refused it and the page is
    // done with the answer (the button is on again).
    const swapTooMuch = async (address: string) => {
      await page.goto(address);
      await walletPage.swapFromSelect.selectOption("BTC");
      await walletPage.swapIntoSelect.selectOption("ETH");
      await walletPage.swapAmountInput.fill("10");
      await walletPage.swapCheckButton.click();
      const answer = page.waitForResponse((response) =>
        /\/api\/bank\/wallet\/swap(\?|$)/.test(response.url()),
      );
      await walletPage.swapConfirmButton.click();
      expect((await answer).status(), "the bank refuses the swap").toBe(409);
      await expect(
        walletPage.swapConfirmButton,
        "the page is done with the answer",
      ).toBeEnabled();
    };

    // Clean: the reason is on the page.
    await swapTooMuch("/app/wallet");
    await expect(walletPage.swapError, "clean, the page says why").toHaveText(
      "There isn't enough to cover that.",
    );

    // Armed: the same refusal, and not a word about it.
    await swapTooMuch(`/app/wallet?runKey=${runKey}`);
    await expect(
      walletPage.swapError,
      "armed, the reason is missing",
    ).toHaveCount(0);
    await expect(walletPage.swapDone, "and nothing was swapped").toHaveCount(0);
  });
});
