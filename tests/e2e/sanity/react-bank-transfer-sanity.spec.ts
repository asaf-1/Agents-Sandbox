// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, moneyAccounts } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../framework/pom/money/BankPage";
import { TransferPage } from "../../../framework/pom/money/TransferPage";

// The sanity test of the Transfer screen (/app/bank/transfer): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-transfer-smoke.spec.ts.

test("the Transfer screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: both buttons and the drop-down react; Review, Back, Confirm, Make another and Back to Bank each do their part",
  );
  const bankPage = new BankPage(page);
  const transferPage = new TransferPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Transfer Screen");
  const [checking, savings] = (await moneyAccounts(page.request)).accounts;

  await transferPage.goto();

  await test.step("the two buttons switch who it goes to", async () => {
    await transferPage.toOtherButton.click();
    await expect(
      transferPage.toOtherButton,
      "Another customer is chosen",
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      transferPage.toNumberInput,
      "and asks for a number",
    ).toBeVisible();
    await transferPage.toOwnButton.click();
    await expect(
      transferPage.toOwnButton,
      "My accounts is chosen",
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      transferPage.toAccountSelect,
      "and lists the accounts",
    ).toBeVisible();
  });

  await test.step("the drop-down changes the account", async () => {
    await transferPage.fromSelect.selectOption(savings.id);
    await expect(transferPage.fromSelect, "Savings is picked").toHaveValue(
      savings.id,
    );
  });

  await test.step("Review shows the details, Back keeps the form, Confirm gives a receipt", async () => {
    await transferPage.fillToOwnAccount(checking.id, "10", "Sanity");
    await transferPage.reviewButton.click();
    await expect(
      transferPage.summaryAmount,
      "the review shows the amount",
    ).toHaveText("$10.00");
    await transferPage.backButton.click();
    await expect(
      transferPage.amountInput,
      "Back keeps what was typed",
    ).toHaveValue("10");
    await transferPage.reviewButton.click();
    await transferPage.confirmButton.click();
    await expect(
      transferPage.receiptAmount,
      "the receipt shows the amount",
    ).toHaveText("$10.00");
  });

  await test.step("the receipt's two buttons work", async () => {
    await transferPage.againButton.click();
    await expect(
      transferPage.form,
      "Make another transfer brings a form",
    ).toBeVisible();
    await transferPage.goto();
    await transferPage.fillToOwnAccount(savings.id, "1");
    await transferPage.reviewButton.click();
    await transferPage.confirmButton.click();
    await transferPage.doneLink.click();
    await expect(bankPage.total, "Back to Bank opens Bank").toBeVisible();
  });
});
