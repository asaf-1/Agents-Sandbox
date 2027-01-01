// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Sign-up through the form, and the id at the end of a test id.
import { signUpWithForm } from "../../../../framework/helpers/bankUi";
// The page object of the screen used here, shared with the other tests.
import { BillPayPage } from "../../../../framework/pom/money/BillPayPage";

// The Bill pay page's payees used only through the page
// (md/plans/ui-only-tests-plan.md, Part A6): the Add payee form's errors, and
// Cancel in the Delete dialog. Deleting after confirming is already covered by
// react-bank-bills-loans.spec.ts.

test.describe("Payee form (UI only)", { tag: "@ui-only" }, () => {
  // Saving the form empty: the bank names both fields, and no payee is saved.
  test("the payee form names a missing name and a missing reference", async ({
    page,
  }) => {
    expected(
      "an empty Save payee: the name rule and the reference rule under their fields; still no payees",
    );
    const billPayPage = new BillPayPage(page);

    await test.step("sign up with the form and open Bill pay", async () => {
      await signUpWithForm(page, "Payee Beginner");
      await billPayPage.goto();
      await expect(
        billPayPage.payeesEmpty,
        "a new customer has no payees",
      ).toHaveText("No payees yet. Save one below.");
    });

    await test.step("press Save payee with both fields empty", async () => {
      await billPayPage.payeeAddButton.click();
    });

    await test.step("read the errors under the fields", async () => {
      await expect(
        billPayPage.payeeNameError,
        "the name's rule is named under the name",
      ).toHaveText("Name the payee in 2 to 60 characters.");
      await expect(
        billPayPage.payeeReferenceError,
        "the reference's rule is named under the reference",
      ).toHaveText(
        "Use 2 to 40 letters, digits, spaces, dots, slashes or dashes.",
      );
      await expect(billPayPage.payeesEmpty, "no payee was saved").toBeVisible();
      fact("refused", "empty name, empty reference");
    });
  });
});
