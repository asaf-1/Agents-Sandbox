// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  // Renamed here, because one test below has its own `expected`.
  expected as expectedResult,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, accounts, payees, loans and sign-in.
import {
  addPayee,
  DEMO,
  moneyAccounts,
  requestLoan,
  signIn,
  signUpCustomer,
  usd,
} from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { BillPayPage } from "../../../../framework/pom/money/BillPayPage";
import { LoanRequestsPage } from "../../../../framework/pom/back-office/LoanRequestsPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// The refusals of react-bank-bills-loans.spec.ts: one type of test per file.
// Sandbox Bank bill pay and loans in the React app. Customers sign up
// through page.request (sharing the page's cookies) or the separate request
// fixture; staff pages sign the browser in as the demo Support or Admin.

test.describe("Sandbox Bank bill pay (/app/bank/bills)", () => {
  // The pay form needs a payee, and won't review an amount bigger than the balance.
  test("the pay form checks the payee and the amount", async ({ page }) => {
    expectedResult(
      "no payee: a payee error; a cent over the balance: 'Checking holds <balance>', and no summary",
    );
    const billPayPage = new BillPayPage(page);
    // A new customer with one payee.
    await signUpCustomer(page.request, "Careful Bill Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    await addPayee(page.request, "Telco Mobile", "415-555-0134");
    fact("balance", checking.balanceCents);
    await billPayPage.goto();

    // An amount but no payee.
    await billPayPage.payAmountInput.fill("50");
    await billPayPage.payReviewButton.click();
    await expect(billPayPage.payPayeeError).toBeVisible();

    await billPayPage.payPayeeSelect.selectOption({ index: 1 });
    // A cent more than Checking actually holds.
    await billPayPage.payAmountInput.fill(
      ((checking.balanceCents + 1) / 100).toFixed(2),
    );
    await billPayPage.payReviewButton.click();
    await expect(billPayPage.payAmountError).toContainText(
      `Checking holds ${usd(checking.balanceCents)}`,
    );
    await expect(billPayPage.paySummary).toHaveCount(0);
  });

  // The demo customer sees their payees with a note, and no forms or delete buttons.
  test("a demo customer sees payees but can't pay or change them", async ({
    page,
  }) => {
    expectedResult(
      "the demo note; City Power listed; no payee form, no pay form, no delete buttons",
    );
    const billPayPage = new BillPayPage(page);
    await signIn(page.request, DEMO.customer);
    await billPayPage.goto();
    await expect(billPayPage.billsDemoNote).toBeVisible();
    await expect(billPayPage.payeesList).toContainText("City Power");
    await expect(billPayPage.payeeForm).toHaveCount(0);
    await expect(billPayPage.payForm).toHaveCount(0);
    await expect(billPayPage.allPayeeDeleteButtons).toHaveCount(0);
  });
});

test.describe("Sandbox Bank loans (/app/bank/loans, /app/admin/loans)", () => {
  // A rejection needs a reason, and the customer can read it.
  test("an Admin rejects with a reason the customer can read", async ({
    page,
    request,
  }) => {
    expectedResult(
      "no reason: 'Say why the loan is rejected.'; with one the dialog closes; the customer's loan reads rejected, 'Income too low.'",
    );
    const bankApi = new BankApi(request);
    const loanRequestsPage = new LoanRequestsPage(page);
    // A new customer asks for a loan.
    await signUpCustomer(request, "Rejected Loan Customer");
    const [checking] = (await moneyAccounts(request)).accounts;
    const loan = await requestLoan(request, checking.id);
    fact("loanId", loan.id);

    // The demo Admin tries to reject with no reason, then with one.
    await signIn(page.request, DEMO.admin);
    await loanRequestsPage.goto();
    await loanRequestsPage.actionsButton(loan.id).click();
    await loanRequestsPage.rejectMenuItem(loan.id).click();
    await loanRequestsPage.decisionConfirmButton.click();
    await expect(loanRequestsPage.decisionError).toHaveText(
      "Say why the loan is rejected.",
    );
    await loanRequestsPage.noteInput.fill("Income too low.");
    await loanRequestsPage.decisionConfirmButton.click();
    await expect(loanRequestsPage.decisionDialog).toHaveCount(0);

    // The customer sees the rejection and the reason.
    const mine = await (await bankApi.loans.listLoans()).json();
    expect(mine.loans[0]).toMatchObject({
      status: "rejected",
      decisionNote: "Income too low.",
    });
  });

  // Support sees Loan requests with a read-only note and no Approve button; a
  // customer is refused the page.
  test("Support sees Loan requests read-only; customers can't open it", async ({
    page,
    request,
  }) => {
    expectedResult(
      "Support: the read-only note, 'Only an Admin' in the menu, no Approve, the sidebar link; a customer: forbidden and no link",
    );
    const appShell = new AppShell(page);
    const loanRequestsPage = new LoanRequestsPage(page);
    // A new customer asks for a loan.
    await signUpCustomer(request, "Waiting Loan Customer");
    const [checking] = (await moneyAccounts(request)).accounts;
    const loan = await requestLoan(request, checking.id);
    fact("loanId", loan.id);

    // As Support: read-only.
    await signIn(page.request, DEMO.support);
    await loanRequestsPage.goto();
    await expect(loanRequestsPage.readonly).toBeVisible();
    await loanRequestsPage.actionsButton(loan.id).click();
    await expect(loanRequestsPage.menuNote(loan.id)).toContainText(
      "Only an Admin",
    );
    await expect(loanRequestsPage.approveMenuItem(loan.id)).toHaveCount(0);
    await expect(appShell.loanRequestsLink).toBeVisible();

    // As a customer: forbidden, and no link.
    await signUpCustomer(page.request, "Curious Loan Customer");
    await loanRequestsPage.goto();
    await expect(loanRequestsPage.forbidden).toBeVisible();
    await expect(appShell.loanRequestsLink).toHaveCount(0);
  });
});
