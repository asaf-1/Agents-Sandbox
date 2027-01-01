// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, buyCoin } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { WalletPage } from "../../../framework/pom/exchange/WalletPage";

// The smoke test of the Wallet screen (/app/wallet): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-wallet-sanity.spec.ts.

test("the Wallet screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Wallet', the menu, and 14 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const walletPage = new WalletPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Wallet Screen");
  await buyCoin(page.request);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await walletPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText("Wallet");
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(walletPage.send, "the Send form").toBeVisible();
    await expect(walletPage.sendSymbolSelect, "the coin to send").toBeVisible();
    await expect(walletPage.sendToInput, "the address").toBeVisible();
    await expect(
      walletPage.sendAmountInput,
      "the amount to send",
    ).toBeVisible();
    await expect(walletPage.sendMemoInput, "the memo").toBeVisible();
    await expect(walletPage.sendCheckButton, "Check the address").toBeVisible();
    await expect(walletPage.swap, "the Swap form").toBeVisible();
    await expect(walletPage.swapFromSelect, "the coin to give").toBeVisible();
    await expect(walletPage.swapIntoSelect, "the coin to get").toBeVisible();
    await expect(
      walletPage.swapAmountInput,
      "the amount to swap",
    ).toBeVisible();
    await expect(
      walletPage.swapCheckButton,
      "See what you'd get",
    ).toBeVisible();
    await expect(walletPage.addresses, "the addresses").toBeVisible();
    await expect(
      walletPage.address("BTC"),
      "the Bitcoin address",
    ).toBeVisible();
    await expect(
      walletPage.historyEmpty,
      "nothing sent or swapped yet",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
