// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The type of a browser page.
import type { Page } from "@playwright/test";
// Money the way the pages print it (a plain formatter; it calls nothing).
import { usd } from "../../../../framework/helpers/bank";
// Sign-up through the form, the accounts as the Bank page shows them, and
// money read back off the page.
import {
  accountsOnPage,
  centsOf,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { CoinPage } from "../../../../framework/pom/exchange/CoinPage";
import { MarketsPage } from "../../../../framework/pom/exchange/MarketsPage";
import { NotificationBell } from "../../../../framework/pom/shell/NotificationBell";
import { PortfolioPage } from "../../../../framework/pom/exchange/PortfolioPage";
import { WalletPage } from "../../../../framework/pom/exchange/WalletPage";

// The exchange, used only through the page (md/plans/ui-only-tests-plan.md,
// Part A+, A17), in every direction: buy a coin from its market page, see it
// in the portfolio, swap it in the wallet, and send it to another customer,
// who sees it arrive. Screens: Markets, a coin's page, Portfolio, Wallet,
// Bank, the bell.

// Buys $500 of Bitcoin on its market page, from the first account. Returns
// the total the quote charged, as the page printed it.
async function buyBitcoin(page: Page): Promise<string> {
  const coinPage = new CoinPage(page);
  const marketsPage = new MarketsPage(page);
  await marketsPage.goto();
  await marketsPage.link("BTC").click();
  await expect(page, "the BTC row opens Bitcoin's page").toHaveURL(
    /\/app\/markets\/BTC$/,
  );
  await coinPage.amountInput.fill("500");
  await coinPage.quoteButton.click();
  const total = await coinPage.quoteTotal.innerText();
  await coinPage.confirmButton.click();
  await expect(
    coinPage.done,
    "the page says the coin was bought",
  ).toContainText("Bought");
  fact("bought for", total);
  return total;
}

test.describe("Markets and wallet (UI only)", { tag: "@ui-only" }, () => {
  // Buy, hold, swap: the money leaves the bank, the portfolio shows each coin.
  test("buy Bitcoin on its market page, see it in the portfolio and the bank, and swap some into Ether", async ({
    page,
  }) => {
    expected(
      "the quote totals $500.00; Bought; Checking down by that total with 'Bought BTC' in the activity; the portfolio holds BTC with the trade; a 0.001 BTC swap says Swapped and the portfolio holds ETH too",
    );
    const bankPage = new BankPage(page);
    const portfolioPage = new PortfolioPage(page);
    const walletPage = new WalletPage(page);

    const [checking] =
      await test.step("sign up with the form and read Checking", async () => {
        await signUpWithForm(page, "Coin Curious");
        return accountsOnPage(page);
      });

    let total = "";
    await test.step("buy $500 of Bitcoin from its market page", async () => {
      total = await buyBitcoin(page);
      expect(total, "the quote spends the $500 asked").toBe("$500.00");
    });

    await test.step("the Bank page shows the money gone and the purchase", async () => {
      await bankPage.goto();
      await expect(
        bankPage.balance(checking.id),
        "Checking is down by the quote's total",
      ).toHaveText(usd(centsOf(checking.balance) - centsOf(total)));
      await expect(
        bankPage.activityTable,
        "the activity names the purchase",
      ).toContainText("Bought BTC");
    });

    await test.step("the portfolio holds Bitcoin and lists the trade", async () => {
      await portfolioPage.goto();
      await expect(
        portfolioPage.cost,
        "what was paid is the quote's total",
      ).toHaveText(total);
      await expect(
        portfolioPage.position("BTC"),
        "a Bitcoin position",
      ).toBeVisible();
      await expect(
        portfolioPage.tradesTable,
        "the trade is listed",
      ).toContainText("Bought");
    });

    await test.step("swap 0.001 BTC into ETH in the wallet", async () => {
      await walletPage.goto();
      await walletPage.swapFromSelect.selectOption("BTC");
      await walletPage.swapIntoSelect.selectOption("ETH");
      await walletPage.swapAmountInput.fill("0.001");
      await walletPage.swapCheckButton.click();
      await expect(
        walletPage.swapGets,
        "the preview says how much Ether comes back",
      ).toContainText("ETH");
      await walletPage.swapConfirmButton.click();
      await expect(
        walletPage.swapDone,
        "the page says it was swapped",
      ).toContainText("Swapped");
    });

    await test.step("the portfolio holds Ether too", async () => {
      await portfolioPage.goto();
      await expect(
        portfolioPage.position("ETH"),
        "an Ether position from the swap",
      ).toBeVisible();
      await expect(
        portfolioPage.position("BTC"),
        "and still some Bitcoin",
      ).toBeVisible();
    });
  });

  // Send: the sender checks and sends; the receiver is told and holds it.
  test("send Bitcoin from the wallet to another customer, who is told and holds it", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "the receiver's BTC address read off their Wallet; the preview shows 0.001 BTC with a fee and a total; 'Sent 0.001 BTC' and a Sent row; the receiver's bell 'Received 0.001 BTC' and a BTC position",
    );
    const walletPage = new WalletPage(page);
    const receiverContext = await browser.newContext({ baseURL });
    const receiver = await receiverContext.newPage();
    const receiverNotificationBell = new NotificationBell(receiver);
    const receiverPortfolioPage = new PortfolioPage(receiver);
    const receiverWalletPage = new WalletPage(receiver);

    let address = "";
    await test.step("the receiver signs up and reads their BTC address", async () => {
      await signUpWithForm(receiver, "Coin Receiver");
      await receiverWalletPage.goto();
      address = await receiverWalletPage.address("BTC").innerText();
      fact("to address", address);
    });

    await test.step("the sender signs up and buys Bitcoin", async () => {
      await signUpWithForm(page, "Coin Sender");
      await buyBitcoin(page);
    });

    await test.step("the sender checks the send, then sends", async () => {
      await walletPage.goto();
      await walletPage.sendToInput.fill(address);
      await walletPage.sendAmountInput.fill("0.001");
      await walletPage.sendMemoInput.fill("for coffee");
      await walletPage.sendCheckButton.click();
      await expect(
        walletPage.sendAmountParsed,
        "the preview reads the amount back",
      ).toHaveText("0.001 BTC");
      await expect(walletPage.sendFee, "and shows a fee").toContainText("BTC");
      await walletPage.sendConfirmButton.click();
      await expect(
        walletPage.sendDone,
        "the page says it was sent",
      ).toContainText("Sent 0.001 BTC");
      await expect(walletPage.sendsTable, "the sends list it").toContainText(
        "Sent",
      );
    });

    await test.step("the receiver is told and holds the Bitcoin", async () => {
      await receiverPortfolioPage.goto();
      await receiverNotificationBell.bellButton.click();
      await expect(
        receiverNotificationBell.allItemMenuItems.first(),
        "the bell says what arrived",
      ).toContainText("Received 0.001 BTC");
      await receiver.keyboard.press("Escape");
      await expect(
        receiverPortfolioPage.position("BTC"),
        "the portfolio holds the Bitcoin",
      ).toBeVisible();
    });

    await receiverContext.close();
  });
});
