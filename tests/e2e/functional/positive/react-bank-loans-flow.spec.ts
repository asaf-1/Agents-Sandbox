// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The demo Admin's email, and money the way the pages print it (plain values;
// neither calls anything).
import { usd } from "../../../../framework/helpers/bank";
// Sign-up and staff sign-in through the forms, the accounts as the Bank page
// shows them, money read back off the page, and the id at the end of a test id.
import {
  accountsOnPage,
  askForLoan,
  centsOf,
  openDecision,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { LoanRequestsPage } from "../../../../framework/pom/back-office/LoanRequestsPage";
import { LoansPage } from "../../../../framework/pom/money/LoansPage";
import { NotificationBell } from "../../../../framework/pom/shell/NotificationBell";

// Loans, used only through the page (md/plans/ui-only-tests-plan.md, Part A+,
// A13), in both directions: the customer asks on Loans with a live quote, the
// demo Admin decides on Loan requests, and the customer sees the decision,
// the bell and, when approved, the money. Screens: Loans, Loan requests, the
// bell, Bank.

test.describe("Loans (UI only)", { tag: "@ui-only" }, () => {
  // Approved: the customer gets the money and is told.
  test("the customer asks with a quote, the Admin approves on Loan requests, and the money arrives", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "Pending on Loans; the Admin's dialog 'Approve $10,000.00 for Car Buyer?'; the row leaves Waiting, Approved under All; the customer's loan Approved, the bell 'Your loan was approved', Checking +1000000",
    );
    const bankPage = new BankPage(page);
    const loansPage = new LoansPage(page);
    const notificationBell = new NotificationBell(page);

    const [checking] =
      await test.step("the customer signs up and reads Checking", async () => {
        await signUpWithForm(page, "Car Buyer");
        return accountsOnPage(page);
      });

    let loanId = "";
    await test.step("the customer asks for $10,000 over 24 months", async () => {
      loanId = await askForLoan(page, "10,000", "Car");
    });

    const adminContext = await browser.newContext({ baseURL });
    const admin = await adminContext.newPage();
    const adminLoanRequestsPage = new LoanRequestsPage(admin);

    await test.step("the Admin approves it with a note", async () => {
      await openDecision(admin, loanId, "approve");
      await expect(
        adminLoanRequestsPage.decisionDialog,
        "the dialog names the amount and the customer",
      ).toContainText("Approve $10,000.00 for Car Buyer?");
      await adminLoanRequestsPage.noteInput.fill("Steady income.");
      await adminLoanRequestsPage.decisionConfirmButton.click();
      await expect(
        adminLoanRequestsPage.decisionDialog,
        "the dialog closes",
      ).toHaveCount(0);
      await expect(
        adminLoanRequestsPage.row(loanId),
        "it leaves the Waiting list",
      ).toHaveCount(0);
      await adminLoanRequestsPage.filterButton("all").click();
      await expect(
        adminLoanRequestsPage.status(loanId),
        "All shows it Approved",
      ).toContainText("Approved");
    });

    await test.step("the customer sees Approved, the bell, and the money", async () => {
      await loansPage.goto();
      await expect(
        loansPage.status(loanId),
        "the customer's loan reads Approved",
      ).toContainText("Approved");
      await notificationBell.bellButton.click();
      await expect(
        notificationBell.allItemMenuItems.first(),
        "the bell says it was approved",
      ).toContainText("Your loan was approved");
      await page.keyboard.press("Escape");
      await bankPage.goto();
      await expect(
        bankPage.balance(checking.id),
        "the $10,000 reached Checking",
      ).toHaveText(usd(centsOf(checking.balance) + 1_000_000));
    });

    await adminContext.close();
  });
});
