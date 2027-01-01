// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, buyCoin } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { WalletPage } from "../../../framework/pom/exchange/WalletPage";

// The sanity test of the Wallet screen (/app/wallet): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-wallet-smoke.spec.ts.

test("the Wallet screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: every drop-down changes; the send check reads the amount back; the swap previews, happens and is listed",
  );
  const walletPage = new WalletPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Wallet Screen");
  await buyCoin(page.request);

  await walletPage.goto();

  await test.step("the Send form: its drop-down, and the check", async () => {
    await walletPage.sendSymbolSelect.selectOption("ETH");
    await expect(walletPage.sendSymbolSelect, "Ether is picked").toHaveValue(
      "ETH",
    );
    await walletPage.sendSymbolSelect.selectOption("BTC");
    await walletPage.sendAmountInput.fill("0.001");
    await walletPage.sendCheckButton.click();
    await expect(
      walletPage.sendAmountParsed,
      "the check reads the amount back",
    ).toHaveText("0.001 BTC");
    await expect(walletPage.sendFee, "with its fee").toContainText("BTC");
    await expect(
      walletPage.sendConfirmButton,
      "and Send it is offered",
    ).toBeVisible();
    await walletPage.sendAmountInput.fill("0.002");
    await expect(
      walletPage.sendCheckButton,
      "a new amount asks for a new check",
    ).toBeVisible();
  });

  await test.step("the Swap form: its drop-downs, the preview and Swap it", async () => {
    await walletPage.swapFromSelect.selectOption("BTC");
    await walletPage.swapIntoSelect.selectOption("ETH");
    await expect(walletPage.swapIntoSelect, "Ether is picked").toHaveValue(
      "ETH",
    );
    await walletPage.swapAmountInput.fill("0.001");
    await walletPage.swapCheckButton.click();
    await expect(
      walletPage.swapGets,
      "the preview says what comes back",
    ).toContainText("ETH");
    await walletPage.swapConfirmButton.click();
    await expect(walletPage.swapDone, "the coins are swapped").toContainText(
      "Swapped",
    );
    await expect(walletPage.swapsTable, "and the swap is listed").toBeVisible();
  });
});
