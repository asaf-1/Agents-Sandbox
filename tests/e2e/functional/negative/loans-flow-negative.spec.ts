// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Sign-up through the form, and the accounts as the Bank page shows them.
import {
  accountsOnPage,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page object of the screen used here, shared with the other tests.
import { LoansPage } from "../../../../framework/pom/money/LoansPage";

// The unhappy side of react-bank-loans-flow.spec.ts, used only through the
// page: amounts outside the limits can't be asked for, and the bank keeps at
// most three requests waiting. No money is paid. Screens: Loans, Bank.

test.describe("Loans, refused (UI only)", { tag: "@ui-only" }, () => {
  test("a loan outside the limits can't be asked for, and a fourth waiting request is refused", async ({
    page,
  }) => {
    expected(
      "$999.99, $1,000,000.01 and a word each show the limits with the button off; three requests are Pending; the fourth says 'You can have up to 3 loan requests waiting.'; still 3 rows, and both balances unchanged",
    );
    const loansPage = new LoansPage(page);

    const accounts =
      await test.step("sign up with the form and read both accounts", async () => {
        await signUpWithForm(page, "Hopeful Borrower");
        return accountsOnPage(page);
      });

    await test.step("amounts outside the limits can't be sent", async () => {
      await loansPage.goto();
      for (const typed of ["999.99", "1,000,000.01", "a lot"]) {
        await loansPage.amountInput.fill(typed);
        await expect(
          loansPage.amountError,
          `"${typed}" is answered with the limits`,
        ).toHaveText("Ask for $1,000.00 to $1,000,000.00.");
        await expect(
          loansPage.submitButton,
          "and the button is off",
        ).toBeDisabled();
      }
      await expect(loansPage.empty, "no loan was asked for").toBeVisible();
    });

    const rows = loansPage.allRows;
    await test.step("three requests are accepted and wait", async () => {
      await loansPage.amountInput.fill("2,000");
      for (let count = 1; count <= 3; count += 1) {
        await loansPage.purposeInput.fill(`Request ${count}`);
        await loansPage.submitButton.click();
        await expect(rows, `${count} on the list`).toHaveCount(count);
      }
    });

    await test.step("the fourth is refused", async () => {
      await loansPage.purposeInput.fill("Request 4");
      await loansPage.submitButton.click();
      await expect(
        loansPage.error,
        "the page says how many may wait",
      ).toHaveText("You can have up to 3 loan requests waiting.");
      await expect(loansPage.sent, "and doesn't say it was sent").toHaveCount(
        0,
      );
    });

    await test.step("after a reload there are three, all Pending", async () => {
      await page.reload();
      await expect(rows, "the fourth was never saved").toHaveCount(3);
      await expect(
        loansPage.allStatuses,
        "each one waits for an Admin",
      ).toHaveText([/Pending/, /Pending/, /Pending/]);
      await expect(
        loansPage.table,
        "and the fourth's purpose is nowhere",
      ).not.toContainText("Request 4");
    });

    await test.step("no money was paid", async () => {
      expect(
        await accountsOnPage(page),
        "the Bank page shows the same accounts and balances",
      ).toEqual(accounts);
    });
  });
});
