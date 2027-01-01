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
import { BankAccountPage } from "../../../framework/pom/money/BankAccountPage";

// The smoke test of the Bank account screen (/app/bank/accounts/:id): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-account-sanity.spec.ts.

test("the Bank account screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Checking', the menu, and 15 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const bankAccountPage = new BankAccountPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Account Screen");
  const [checking] = (await moneyAccounts(page.request)).accounts;

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await bankAccountPage.goto(checking.id);
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Checking",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(bankAccountPage.number, "the account number").toBeVisible();
    await expect(bankAccountPage.balance, "the balance").toBeVisible();
    await expect(bankAccountPage.backLink, "the way back").toBeVisible();
    await expect(bankAccountPage.sendLink, "Send money").toBeVisible();
    await expect(bankAccountPage.filtersForm, "the filters").toBeVisible();
    await expect(bankAccountPage.fromInput, "the from date").toBeVisible();
    await expect(bankAccountPage.toInput, "the to date").toBeVisible();
    await expect(
      bankAccountPage.typeSelect,
      "the type drop-down",
    ).toBeVisible();
    await expect(bankAccountPage.minInput, "the lowest amount").toBeVisible();
    await expect(bankAccountPage.maxInput, "the highest amount").toBeVisible();
    await expect(bankAccountPage.applyButton, "Apply").toBeVisible();
    await expect(bankAccountPage.clearButton, "Clear").toBeVisible();
    await expect(
      bankAccountPage.count,
      "how many lines there are",
    ).toBeVisible();
    await expect(
      bankAccountPage.statementDownloadLink,
      "the statement download",
    ).toBeVisible();
    await expect(bankAccountPage.table, "the history").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
