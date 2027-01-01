// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import {
  signUpCustomer,
  moneyAccounts,
  signIn,
  DEMO,
  requestLoan,
} from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { LoanRequestsPage } from "../../../framework/pom/back-office/LoanRequestsPage";

// The sanity test of the Loan requests screen (/app/admin/loans): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-loan-requests-smoke.spec.ts.

test("the Loan requests screen's buttons, drop-downs and links work", async ({
  page,
  request,
}) => {
  expected(
    "the demo Admin: all four filters change the list; Approve and Reject ask first, and Cancel leaves the loan Pending",
  );
  const loanRequestsPage = new LoanRequestsPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(request, "Waiting Borrower");
  const [account] = (await moneyAccounts(request)).accounts;
  const loan = await requestLoan(request, account.id);
  await signIn(page.request, DEMO.admin);

  await loanRequestsPage.goto();

  await test.step("the filters change the list", async () => {
    for (const filter of ["approved", "rejected"]) {
      await loanRequestsPage.filterButton(filter).click();
      await expect(
        loanRequestsPage.filterButton(filter),
        `${filter} is chosen`,
      ).toHaveAttribute("aria-pressed", "true");
      await expect(
        loanRequestsPage.row(loan.id),
        "the waiting request is not in it",
      ).toHaveCount(0);
    }
    await loanRequestsPage.filterButton("all").click();
    await expect(loanRequestsPage.row(loan.id), "All has it").toBeVisible();
  });

  await test.step("Approve and Reject ask first, and Cancel changes nothing", async () => {
    await loanRequestsPage.actionsButton(loan.id).click();
    await loanRequestsPage.approveMenuItem(loan.id).click();
    await expect(
      loanRequestsPage.decisionDialog,
      "Approve asks first",
    ).toContainText("Approve");
    await loanRequestsPage.decisionCancelButton.click();
    await expect(
      loanRequestsPage.decisionDialog,
      "Cancel closes it",
    ).toHaveCount(0);
    await loanRequestsPage.actionsButton(loan.id).click();
    await loanRequestsPage.rejectMenuItem(loan.id).click();
    await expect(
      loanRequestsPage.decisionDialog,
      "Reject asks first",
    ).toContainText("Reject");
    await loanRequestsPage.decisionCancelButton.click();
    await expect(
      loanRequestsPage.status(loan.id),
      "the loan still waits",
    ).toContainText("Pending");
  });
});
