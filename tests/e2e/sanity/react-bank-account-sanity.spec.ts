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
import { TransferPage } from "../../../framework/pom/money/TransferPage";

// The sanity test of the Bank account screen (/app/bank/accounts/:id): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-account-smoke.spec.ts.

test("the Bank account screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: the filters narrow and clear; a line's menu opens and closes; Send money and Back open their screens",
  );
  const bankAccountPage = new BankAccountPage(page);
  const bankPage = new BankPage(page);
  const transferPage = new TransferPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Account Screen");
  const [checking] = (await moneyAccounts(page.request)).accounts;

  await bankAccountPage.goto(checking.id);

  await test.step("the filters narrow the history, and Clear brings it back", async () => {
    await bankAccountPage.minInput.fill("999999");
    await bankAccountPage.applyButton.click();
    await expect(bankAccountPage.empty, "nothing is that large").toBeVisible();
    await bankAccountPage.clearButton.click();
    await expect(bankAccountPage.table, "the history is back").toBeVisible();
    await bankAccountPage.typeSelect.selectOption({ index: 1 });
    await expect(
      bankAccountPage.typeSelect,
      "a type is picked",
    ).not.toHaveValue("");
    await bankAccountPage.applyButton.click();
    await expect(bankAccountPage.count, "the count answers").toBeVisible();
    await bankAccountPage.clearButton.click();
    await expect(bankAccountPage.table, "the history is back").toBeVisible();
  });

  await test.step("a line's menu opens, and the statement has its address", async () => {
    await bankAccountPage.allActionsButtons.first().click();
    await expect(
      bankAccountPage.allReportMenuItems.first(),
      "Report a problem is offered",
    ).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(
      bankAccountPage.allReportMenuItems,
      "Escape closes the menu",
    ).toHaveCount(0);
    await expect(
      bankAccountPage.statementDownloadLink,
      "the statement is this account's",
    ).toHaveAttribute("href", new RegExp(checking.id));
  });

  await test.step("Send money and the way back open their screens", async () => {
    await bankAccountPage.sendLink.click();
    await expect(
      transferPage.fromSelect,
      "Transfer starts from this account",
    ).toHaveValue(checking.id);
    await page.goBack();
    await expect(
      bankAccountPage.number,
      "Back returns to the account",
    ).toBeVisible();
    await bankAccountPage.backLink.click();
    await expect(bankPage.total, "Bank opens").toBeVisible();
  });
});
