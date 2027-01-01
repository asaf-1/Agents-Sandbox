// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, moneyAccounts } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { BankAccountPage } from "../../../framework/pom/money/BankAccountPage";
import { BankPage } from "../../../framework/pom/money/BankPage";
import { MoneyDialogs } from "../../../framework/pom/money/MoneyDialogs";
import { TransferPage } from "../../../framework/pom/money/TransferPage";

// The sanity test of the Bank screen (/app/bank): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-smoke.spec.ts.

test("the Bank screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: both dialogs open, react and close; View, Transfer on the card and Transfer at the top open their screens",
  );
  const bankAccountPage = new BankAccountPage(page);
  const bankPage = new BankPage(page);
  const moneyDialogs = new MoneyDialogs(page);
  const transferPage = new TransferPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Bank Screen");
  const [checking] = (await moneyAccounts(page.request)).accounts;

  await bankPage.goto();

  await test.step("Add funds opens, a quick amount fills the box, Cancel closes it", async () => {
    await moneyDialogs.accountAddFundsButton(checking.id).click();
    await expect(moneyDialogs.addFundsDialog, "the dialog opens").toBeVisible();
    await moneyDialogs.addFundsQuickButton("1000").click();
    await expect(
      moneyDialogs.addFundsAmountInput,
      "the quick amount is in the box",
    ).toHaveValue("1000");
    await moneyDialogs.addFundsCancelButton.click();
    await expect(moneyDialogs.addFundsDialog, "the dialog closes").toHaveCount(
      0,
    );
  });

  await test.step("Open account opens, its drop-down changes, Cancel closes it", async () => {
    await moneyDialogs.bankOpenAccountButton.click();
    await expect(moneyDialogs.accountDialog, "the dialog opens").toBeVisible();
    await moneyDialogs.accountKindSelect.selectOption("savings");
    await expect(
      moneyDialogs.accountKindSelect,
      "the kind is picked",
    ).toHaveValue("savings");
    await moneyDialogs.accountCancelButton.click();
    await expect(moneyDialogs.accountDialog, "the dialog closes").toHaveCount(
      0,
    );
  });

  await test.step("the links open the account and the Transfer screen", async () => {
    await bankPage.viewLink(checking.id).click();
    await expect(
      bankAccountPage.number,
      "View opens the account",
    ).toContainText(checking.number);
    await page.goBack();
    await expect(bankPage.total, "Back returns to Bank").toBeVisible();
    await bankPage.accountTransferLink(checking.id).click();
    await expect(
      transferPage.fromSelect,
      "Transfer starts from that account",
    ).toHaveValue(checking.id);
    await page.goBack();
    await expect(bankPage.total, "Back returns to Bank").toBeVisible();
    await bankPage.transferLink.click();
    await expect(
      transferPage.form,
      "the top Transfer button opens the form",
    ).toBeVisible();
  });
});
