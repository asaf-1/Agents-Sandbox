// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The type of a browser page.
import type { Page } from "@playwright/test";
// The demo customer and the demo password (plain values).
import { DEMO, DEMO_PASSWORD } from "../../../../framework/helpers/bank";
// Sign-up and sign-in through the forms, the accounts as the Bank page shows
// them, and money read back off the page.
import {
  accountsOnPage,
  centsOf,
  signInWithForm,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { CoinPage } from "../../../../framework/pom/exchange/CoinPage";
import { PortfolioPage } from "../../../../framework/pom/exchange/PortfolioPage";
import { WalletPage } from "../../../../framework/pom/exchange/WalletPage";

// The unhappy side of react-bank-markets-wallet-flow.spec.ts, used only
// through the page: a customer can't buy with money they don't have, sell or
// swap coin they don't hold, or send coin to a wrong address, and the page says
// why each time. Screens: a coin's page, Portfolio, Wallet, Bank.

// How much Bitcoin the Portfolio says the customer holds, like "0.008 BTC".
// The quantity only: the price beside it moves by itself.
async function bitcoinHeld(page: Page): Promise<string> {
  const portfolioPage = new PortfolioPage(page);
  await portfolioPage.goto();
  const held = await portfolioPage.quantity("BTC").innerText();
  fact("held", held);
  return held;
}

// Signs up a customer with the form and buys $500 of Bitcoin on its page.
// Returns how much they hold.
async function signUpAndBuyBitcoin(page: Page, name: string): Promise<string> {
  const coinPage = new CoinPage(page);
  await signUpWithForm(page, name);
  await coinPage.goto("BTC");
  await coinPage.amountInput.fill("500");
  await coinPage.quoteButton.click();
  await coinPage.confirmButton.click();
  await expect(coinPage.done, "the Bitcoin is bought").toContainText("Bought");
  return bitcoinHeld(page);
}

// Fills in the wallet's Send form, checks it, then sends.
async function sendOnPage(
  page: Page,
  address: string,
  amount: string,
  memo = "",
): Promise<void> {
  const walletPage = new WalletPage(page);
  await walletPage.sendToInput.fill(address);
  await walletPage.sendAmountInput.fill(amount);
  await walletPage.sendMemoInput.fill(memo);
  await walletPage.sendCheckButton.click();
  await walletPage.sendConfirmButton.click();
}

// Fills in the wallet's Swap form, Bitcoin into Ether, prices it, then swaps.
async function swapOnPage(page: Page, amount: string): Promise<void> {
  const walletPage = new WalletPage(page);
  await walletPage.swapFromSelect.selectOption("BTC");
  await walletPage.swapIntoSelect.selectOption("ETH");
  await walletPage.swapAmountInput.fill(amount);
  await walletPage.swapCheckButton.click();
  await walletPage.swapConfirmButton.click();
}

test.describe(
  "Markets and wallet, refused (UI only)",
  { tag: "@ui-only" },
  () => {
    // Buying and selling on the coin's own page.
    test("buying with more than the account holds, and selling a coin you don't hold, are refused", async ({
      page,
    }) => {
      expected(
        "a buy for $1 more than Checking holds gets a price and is refused at Confirm; selling 1 BTC with none is refused at the price; both say 'There isn't enough to cover that.'; the portfolio is empty and both balances unchanged",
      );
      const coinPage = new CoinPage(page);
      const portfolioPage = new PortfolioPage(page);

      const accounts =
        await test.step("sign up with the form and read both accounts", async () => {
          await signUpWithForm(page, "Overreaching Trader");
          return accountsOnPage(page);
        });
      const [checking] = accounts;

      await test.step("buy Bitcoin for $1 more than Checking holds", async () => {
        await coinPage.goto("BTC");
        await coinPage.accountSelect.selectOption(checking.id);
        await coinPage.amountInput.fill(
          ((centsOf(checking.balance) + 100) / 100).toFixed(2),
        );
        await coinPage.quoteButton.click();
        await coinPage.confirmButton.click();
        await expect(
          coinPage.error,
          "the bank says the money isn't there",
        ).toHaveText("There isn't enough to cover that.");
        await expect(coinPage.done, "and nothing was bought").toHaveCount(0);
      });

      await test.step("sell one Bitcoin without holding any", async () => {
        await coinPage.sideButton("sell").click();
        await expect(
          coinPage.holding,
          "the panel says there is none to sell",
        ).toHaveText("You hold 0 BTC");
        await coinPage.amountInput.fill("1");
        await coinPage.quoteButton.click();
        await expect(
          coinPage.error,
          "the bank says the coin isn't there",
        ).toHaveText("There isn't enough to cover that.");
        await expect(
          coinPage.confirmButton,
          "and there is no price to confirm",
        ).toHaveCount(0);
      });

      await test.step("the portfolio is empty and no money left the bank", async () => {
        await portfolioPage.goto();
        await expect(portfolioPage.empty, "no coin is held").toBeVisible();
        expect(
          await accountsOnPage(page),
          "the Bank page shows the same accounts and balances",
        ).toEqual(accounts);
      });
    });

    // Sending and swapping in the wallet.
    test("coin can't go to your own address or another coin's, and more than you hold can't be swapped", async ({
      page,
    }) => {
      expected(
        "after buying $500 of BTC: the sender's own BTC address says 'That's your own address.'; an ETH address says it isn't a BTC one; a swap of 10 BTC says 'There isn't enough to cover that.'; the BTC held is unchanged, with no ETH and no sends",
      );
      const portfolioPage = new PortfolioPage(page);
      const walletPage = new WalletPage(page);

      let held = "";
      await test.step("sign up with the form and buy $500 of Bitcoin", async () => {
        held = await signUpAndBuyBitcoin(page, "Careless Holder");
      });

      await test.step("sending to your own address, and to an Ether one, is refused", async () => {
        await walletPage.goto();
        const own = await walletPage.address("BTC").innerText();
        const ether = await walletPage.address("ETH").innerText();
        // The address typed, and what the form says about it.
        const refused: [string, string][] = [
          [own, "That's your own address."],
          [ether, "That's a ETH address, not a BTC one."],
        ];
        for (const [address, message] of refused) {
          await sendOnPage(page, address, "0.001");
          await expect(
            walletPage.sendToError,
            `${address} is refused`,
          ).toHaveText(message);
        }
        await expect(walletPage.sendDone, "nothing was sent").toHaveCount(0);
      });

      await test.step("swapping 10 Bitcoin, far more than is held, is refused", async () => {
        await swapOnPage(page, "10");
        await expect(walletPage.swapError, "the page says why").toHaveText(
          "There isn't enough to cover that.",
        );
        await expect(walletPage.swapDone, "nothing was swapped").toHaveCount(0);
      });

      await test.step("the same Bitcoin is held, and nothing else", async () => {
        expect(await bitcoinHeld(page), "not one coin left").toBe(held);
        await expect(
          portfolioPage.position("ETH"),
          "no Ether came from the swap",
        ).toHaveCount(0);
        await walletPage.goto();
        await expect(
          walletPage.historyEmpty,
          "the wallet lists no sends and no swaps",
        ).toBeVisible();
      });
    });

    // Refusals about no field of the form: the reason still has to be shown.
    test("a send the bank refuses says why: too much coin, too long a memo, and a demo account", async ({
      page,
      browser,
      baseURL,
    }) => {
      // Three browsers, two sign-ups and a sign-in: three times the usual
      // limit, like the other two-sided flows, so a slower GitHub runner
      // doesn't cut it off.
      test.slow();
      expected(
        "sending 10 BTC: 'There isn't enough to cover that.'; a memo of 141 characters: 'Keep the memo under 140 characters.'; a demo customer: 'Demo accounts are read-only…' for a send and a swap; the sender holds the same BTC and the receiver none",
      );
      const walletPage = new WalletPage(page);
      const receiverContext = await browser.newContext({ baseURL });
      const receiver = await receiverContext.newPage();
      const receiverPortfolioPage = new PortfolioPage(receiver);
      const receiverWalletPage = new WalletPage(receiver);

      let address = "";
      await test.step("the receiver signs up and reads their BTC address", async () => {
        await signUpWithForm(receiver, "Unpaid Receiver");
        await receiverWalletPage.goto();
        address = await receiverWalletPage.address("BTC").innerText();
        fact("to address", address);
      });

      let held = "";
      await test.step("the sender signs up and buys $500 of Bitcoin", async () => {
        held = await signUpAndBuyBitcoin(page, "Overdrawn Sender");
        await walletPage.goto();
      });

      await test.step("sending 10 Bitcoin, far more than is held, says why", async () => {
        await sendOnPage(page, address, "10");
        await expect(
          walletPage.sendError,
          "the page says the coin isn't there",
        ).toHaveText("There isn't enough to cover that.");
      });

      await test.step("a memo one character too long says why", async () => {
        await sendOnPage(page, address, "0.001", "m".repeat(141));
        await expect(
          walletPage.sendError,
          "the page says how long it may be",
        ).toHaveText("Keep the memo under 140 characters.");
      });

      await test.step("a demo customer is told they can't send or swap", async () => {
        const demoContext = await browser.newContext({ baseURL });
        const demo = await demoContext.newPage();
        const demoWalletPage = new WalletPage(demo);
        await signInWithForm(demo, DEMO.customer, DEMO_PASSWORD);
        await demoWalletPage.goto();
        const readOnly =
          "Demo accounts are read-only. Sign up for your own account to try this.";
        await sendOnPage(demo, address, "0.001");
        await expect(
          demoWalletPage.sendError,
          "the Send form says so",
        ).toHaveText(readOnly);
        await swapOnPage(demo, "0.001");
        await expect(
          demoWalletPage.swapError,
          "and so does the Swap form",
        ).toHaveText(readOnly);
        await demoContext.close();
      });

      await test.step("nothing left the sender, and nothing arrived", async () => {
        expect(await bitcoinHeld(page), "the sender holds the same").toBe(held);
        await receiverPortfolioPage.goto();
        await expect(
          receiverPortfolioPage.empty,
          "the receiver holds no coin",
        ).toBeVisible();
      });

      await receiverContext.close();
    });
  },
);
