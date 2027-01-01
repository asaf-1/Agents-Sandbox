// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, moneyAccounts } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { BankPage } from "../../../framework/pom/money/BankPage";
import { MoneyDialogs } from "../../../framework/pom/money/MoneyDialogs";

// The smoke test of the Bank screen (/app/bank): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-sanity.spec.ts.

test("the Bank screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Bank', the menu, and 11 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const bankPage = new BankPage(page);
  const moneyDialogs = new MoneyDialogs(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Bank Screen");
  const [checking, savings] = (await moneyAccounts(page.request)).accounts;

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await bankPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText("Bank");
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(bankPage.total, "the total").toBeVisible();
    await expect(bankPage.transferLink, "Transfer").toBeVisible();
    await expect(
      bankPage.accountCard(checking.id),
      "Checking's card",
    ).toBeVisible();
    await expect(
      bankPage.accountCard(savings.id),
      "Savings' card",
    ).toBeVisible();
    await expect(
      bankPage.balance(checking.id),
      "Checking's balance",
    ).toBeVisible();
    await expect(
      bankPage.number(checking.id),
      "Checking's number",
    ).toBeVisible();
    await expect(
      bankPage.viewLink(checking.id),
      "View on Checking",
    ).toBeVisible();
    await expect(
      bankPage.accountTransferLink(checking.id),
      "Transfer on Checking",
    ).toBeVisible();
    await expect(
      moneyDialogs.accountAddFundsButton(checking.id),
      "Add funds on Checking",
    ).toBeVisible();
    await expect(
      moneyDialogs.bankOpenAccountButton,
      "Open account",
    ).toBeVisible();
    await expect(bankPage.activityTable, "the latest activity").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
