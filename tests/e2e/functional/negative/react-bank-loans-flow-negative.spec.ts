// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Sign-up and staff sign-in through the forms, the accounts as the Bank page
// shows them, money read back off the page, and the id at the end of a test id.
import {
  accountsOnPage,
  askForLoan,
  openDecision,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { LoanRequestsPage } from "../../../../framework/pom/back-office/LoanRequestsPage";
import { LoansPage } from "../../../../framework/pom/money/LoansPage";
import { NotificationBell } from "../../../../framework/pom/shell/NotificationBell";

// The refusals of react-bank-loans-flow.spec.ts: one type of test per file.

// Loans, used only through the page (md/plans/ui-only-tests-plan.md, Part A+,
// A13), in both directions: the customer asks on Loans with a live quote, the
// demo Admin decides on Loan requests, and the customer sees the decision,
// the bell and, when approved, the money. Screens: Loans, Loan requests, the
// bell, Bank.

test.describe("Loans (UI only)", { tag: "@ui-only" }, () => {
  // Rejected: a reason is required, and the customer reads it; no money.
  test("the Admin rejects with a reason, and the customer reads it with no money paid", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "no reason: 'Say why the loan is rejected.'; with one the dialog closes; the customer's loan Rejected with 'Income too low.', the bell 'Your loan was rejected', Checking as before",
    );
    const bankPage = new BankPage(page);
    const loansPage = new LoansPage(page);
    const notificationBell = new NotificationBell(page);

    const [checking] =
      await test.step("the customer signs up and reads Checking", async () => {
        await signUpWithForm(page, "Hopeful Borrower");
        return accountsOnPage(page);
      });

    let loanId = "";
    await test.step("the customer asks for $5,000 over 24 months", async () => {
      loanId = await askForLoan(page, "5,000", "Boat");
    });

    const adminContext = await browser.newContext({ baseURL });
    const admin = await adminContext.newPage();
    const adminLoanRequestsPage = new LoanRequestsPage(admin);

    await test.step("the Admin tries to reject with no reason, then gives one", async () => {
      await openDecision(admin, loanId, "reject");
      await adminLoanRequestsPage.decisionConfirmButton.click();
      await expect(
        adminLoanRequestsPage.decisionError,
        "a rejection needs a reason",
      ).toHaveText("Say why the loan is rejected.");
      await adminLoanRequestsPage.noteInput.fill("Income too low.");
      await adminLoanRequestsPage.decisionConfirmButton.click();
      await expect(
        adminLoanRequestsPage.decisionDialog,
        "the dialog closes",
      ).toHaveCount(0);
    });

    await test.step("the customer reads Rejected and the reason; no money", async () => {
      await loansPage.goto();
      const status = loansPage.status(loanId);
      await expect(status, "the loan reads Rejected").toContainText("Rejected");
      await expect(status, "with the Admin's reason").toContainText(
        "Income too low.",
      );
      await notificationBell.bellButton.click();
      await expect(
        notificationBell.allItemMenuItems.first(),
        "the bell says it was rejected",
      ).toContainText("Your loan was rejected");
      await page.keyboard.press("Escape");
      await bankPage.goto();
      await expect(
        bankPage.balance(checking.id),
        "no money was paid",
      ).toHaveText(checking.balance);
    });

    await adminContext.close();
  });
});
