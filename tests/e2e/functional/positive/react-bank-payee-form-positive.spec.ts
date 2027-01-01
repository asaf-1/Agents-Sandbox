// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Sign-up through the form, and the id at the end of a test id.
import {
  idFromTestId,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page object of the screen used here, shared with the other tests.
import { BillPayPage } from "../../../../framework/pom/money/BillPayPage";

// The positive side of react-bank-payee-form.spec.ts: one type of test per file.

// The Bill pay page's payees used only through the page
// (md/plans/ui-only-tests-plan.md, Part A6): the Add payee form's errors, and
// Cancel in the Delete dialog. Deleting after confirming is already covered by
// react-bank-bills-loans.spec.ts.

test.describe("Payee form (UI only)", { tag: "@ui-only" }, () => {
  // Delete asks first; Cancel keeps the payee, also after a reload.
  test("Cancel in the Delete dialog keeps the payee", async ({ page }) => {
    expected(
      "Water Works saved; Delete opens 'Delete Water Works?'; Cancel closes it; the payee is still listed, also after a reload",
    );
    const billPayPage = new BillPayPage(page);
    const name = "Water Works";
    const reference = "WW-2041";

    await test.step("sign up with the form and open Bill pay", async () => {
      await signUpWithForm(page, "Payee Keeper");
      await billPayPage.goto();
    });

    // The new payee's row; its id is the end of the row's test id.
    let payeeId = "";
    await test.step("save a payee with the form", async () => {
      await billPayPage.payeeNameInput.fill(name);
      await billPayPage.payeeReferenceInput.fill(reference);
      await billPayPage.payeeAddButton.click();
      const row = billPayPage.allPayeeRows;
      await expect(row, "the payee is listed").toHaveCount(1);
      await expect(row, "with its name and reference").toContainText(
        `${name} ${reference}`,
      );
      payeeId = await idFromTestId(row, "payee-row-");
      fact("payeeId", payeeId);
    });

    await test.step("press Delete, read the question, press Cancel", async () => {
      await billPayPage.payeeDeleteButton(payeeId).click();
      const dialog = billPayPage.payeeDeleteDialog;
      await expect(dialog, "Delete asks first, naming the payee").toContainText(
        `Delete ${name}?`,
      );
      await billPayPage.payeeDeleteCancelButton.click();
      await expect(dialog, "Cancel closes the dialog").toBeHidden();
    });

    await test.step("the payee is still there, also after a reload", async () => {
      await expect(
        billPayPage.payeeRow(payeeId),
        "the payee stays after Cancel",
      ).toContainText(name);
      await page.reload();
      await expect(
        billPayPage.payeeRow(payeeId),
        "the bank kept the payee",
      ).toContainText(name);
    });
  });
});
