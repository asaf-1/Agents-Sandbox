// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, addPayee } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { BillPayPage } from "../../../framework/pom/money/BillPayPage";

// The sanity test of the Bill pay screen (/app/bank/bills): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-bills-smoke.spec.ts.

test("the Bill pay screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: a payee saves and its Delete dialog opens and closes; Review, Back, Confirm and Pay another work; both schedule drop-downs change",
  );
  const billPayPage = new BillPayPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Bills Screen");
  await addPayee(page.request);

  await billPayPage.goto();

  await test.step("a payee can be saved, and its Delete dialog opens and closes", async () => {
    await billPayPage.payeeNameInput.fill("Water Works");
    await billPayPage.payeeReferenceInput.fill("ACC-200345");
    await billPayPage.payeeAddButton.click();
    await expect(
      billPayPage.payeesList,
      "the new payee is listed",
    ).toContainText("Water Works");
    await billPayPage.allPayeeDeleteButtons.first().click();
    await expect(
      billPayPage.payeeDeleteDialog,
      "Delete asks first",
    ).toBeVisible();
    await billPayPage.payeeDeleteCancelButton.click();
    await expect(billPayPage.payeeDeleteDialog, "Cancel closes it").toHaveCount(
      0,
    );
  });

  await test.step("the pay form's drop-down, Review, Back and Confirm", async () => {
    await billPayPage.payPayeeSelect.selectOption({
      label: "City Power · ACC-100234",
    });
    await billPayPage.payAmountInput.fill("10");
    await billPayPage.payReviewButton.click();
    await expect(
      billPayPage.paySummaryAmount,
      "the review shows the amount",
    ).toHaveText("$10.00");
    await billPayPage.payBackButton.click();
    await expect(billPayPage.payForm, "Back shows the form").toBeVisible();
    await billPayPage.payReviewButton.click();
    await billPayPage.payConfirmButton.click();
    await expect(
      billPayPage.payReceiptAmount,
      "the receipt names the bill",
    ).toHaveText("$10.00 to City Power");
    await billPayPage.payAgainButton.click();
    await expect(
      billPayPage.payForm,
      "Pay another bill brings the form",
    ).toBeVisible();
  });

  await test.step("the schedule's drop-downs change", async () => {
    await billPayPage.schedRepeatSelect.selectOption("monthly");
    await expect(
      billPayPage.schedRepeatSelect,
      "every month is picked",
    ).toHaveValue("monthly");
    await billPayPage.schedPayeeSelect.selectOption({ index: 1 });
    await expect(
      billPayPage.schedPayeeSelect,
      "a payee is picked",
    ).not.toHaveValue("");
  });
});
