// axe-core's Playwright runner, which checks a page for accessibility problems.
import AxeBuilder from "@axe-core/playwright";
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
  balanceOf,
  DEMO,
  moneyAccounts,
  requestLoan,
  signIn,
  signUpCustomer,
  usd,
} from "../../../../framework/helpers/bank";
// Waits for what a page shows once its data has arrived.
import { waitForTestIds } from "../../../../framework/helpers/pageLoaded";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { BillPayPage } from "../../../../framework/pom/money/BillPayPage";
import { LoanRequestsPage } from "../../../../framework/pom/back-office/LoanRequestsPage";
import { LoansPage } from "../../../../framework/pom/money/LoansPage";

// Sandbox Bank bill pay and loans in the React app. Customers sign up
// through page.request (sharing the page's cookies) or the separate request
// fixture; staff pages sign the browser in as the demo Support or Admin.

test.describe("Sandbox Bank bill pay (/app/bank/bills)", () => {
  // Save a payee on the page, then pay $120.50 through Review and Confirm,
  // and see the receipt and the history.
  test("save a payee, then pay a bill with a review and a receipt", async ({
    page,
  }) => {
    expectedResult(
      "payee saved; summary $120.50; receipt '$120.50 to City Power' with the new balance; 'October' in payments; Checking -12050",
    );
    const billPayPage = new BillPayPage(page);
    // A new customer with no payees yet.
    await signUpCustomer(page.request, "Bill Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.id);
    fact("balance", checking.balanceCents);
    await billPayPage.goto();
    await expect(billPayPage.payNeedsPayee).toBeVisible();

    // Save City Power as a payee.
    await billPayPage.payeeNameInput.fill("City Power");
    await billPayPage.payeeReferenceInput.fill("ACC-100234");
    await billPayPage.payeeAddButton.click();
    await expect(billPayPage.payeesList).toContainText("City Power");

    // Pay it $120.50, review, then confirm.
    await billPayPage.payPayeeSelect.selectOption({
      label: "City Power · ACC-100234",
    });
    await billPayPage.payAmountInput.fill("120.50");
    await billPayPage.payMemoInput.fill("October");
    await billPayPage.payReviewButton.click();
    await expect(billPayPage.paySummaryAmount).toHaveText("$120.50");
    await billPayPage.payConfirmButton.click();

    // The receipt, the history, and the balance.
    await expect(billPayPage.payReceiptAmount).toHaveText(
      "$120.50 to City Power",
    );
    await expect(billPayPage.payReceiptBalance).toHaveText(
      usd(checking.balanceCents - 12_050),
    );
    await expect(billPayPage.paymentsTable).toContainText("October");
    expect(await balanceOf(page.request, checking.id)).toBe(
      checking.balanceCents - 12_050,
    );
  });

  // A payee is deleted after a confirm dialog.
  test("delete a payee after confirming", async ({ page }) => {
    expectedResult(
      "the dialog asks 'Delete Old Gym?'; after confirming the row is gone and the empty state shows",
    );
    const billPayPage = new BillPayPage(page);
    // A new customer with one payee.
    await signUpCustomer(page.request, "Tidy Customer");
    const payee = await addPayee(page.request, "Old Gym", "GYM-1");
    fact("payeeId", payee.id);
    await billPayPage.goto();

    // Delete it, confirming in the dialog.
    await billPayPage.payeeDeleteButton(payee.id).click();
    await expect(billPayPage.payeeDeleteDialog).toContainText(
      "Delete Old Gym?",
    );
    await billPayPage.payeeDeleteConfirmButton.click();
    await expect(billPayPage.payeeRow(payee.id)).toHaveCount(0);
    await expect(billPayPage.payeesEmpty).toBeVisible();
  });
});

test.describe("Sandbox Bank loans (/app/bank/loans, /app/admin/loans)", () => {
  // The loan form shows a live quote that adds up, a 36-month schedule ending
  // at zero, refuses a too-small amount, and sends a pending request.
  test("ask for a loan with a live quote and its schedule", async ({
    page,
  }) => {
    expectedResult(
      "a % APR and a monthly payment that follows from it; total > $25,000; 36 schedule rows ending $0.00; $500 refused; sent as Pending for Kitchen",
    );
    const loansPage = new LoansPage(page);
    // A new customer asks for $25,000 over 36 months.
    await signUpCustomer(page.request, "Loan Customer");
    await loansPage.goto();

    await loansPage.amountInput.fill("25,000");
    await loansPage.termSelect.selectOption("36");

    // The rate is this customer's own, so the quote is checked for sense and
    // for agreeing with itself rather than against a published rate card.
    await expect(loansPage.quoteApr).toHaveText(/^\d+\.\d{2}%$/);
    await expect(loansPage.quoteMonthly).toHaveText(/^\$\d{3}\.\d{2}$/);
    const apr = Number(
      (await loansPage.quoteApr.textContent())!.replace("%", ""),
    );
    const monthly = apr / 100 / 12;
    const expected = Math.round(
      (2_500_000 * monthly) / (1 - Math.pow(1 + monthly, -36)),
    );
    fact("apr %", apr);
    fact("monthly", expected);
    await expect(loansPage.quoteMonthly).toHaveText(usd(expected));
    // The last payment settles the balance exactly, so the total is a few
    // cents off 36 even payments. It must still be more than what was
    // borrowed: the difference is the interest.
    const total = Number(
      (await loansPage.quoteTotal.textContent())!.replace(/[$,]/g, ""),
    );
    expect(total).toBeGreaterThan(25_000);
    expect(Math.abs(total * 100 - expected * 36)).toBeLessThan(10_000);

    // The schedule: 36 rows, the last one leaving nothing owed.
    await loansPage.quoteToggleScheduleButton.click();
    await expect(loansPage.allQuoteScheduleRows).toHaveCount(36);
    await expect(loansPage.quoteScheduleBalance("36")).toHaveText("$0.00");

    // $500 is too small: an error, and the button is disabled.
    await loansPage.amountInput.fill("500");
    await expect(loansPage.amountError).toBeVisible();
    await expect(loansPage.submitButton).toBeDisabled();

    // Back to $25,000 for a kitchen: sent, and listed as Pending.
    await loansPage.amountInput.fill("25,000");
    await loansPage.purposeInput.fill("Kitchen");
    await loansPage.submitButton.click();
    await expect(loansPage.sent).toContainText("$25,000.00");
    const row = loansPage.allRows;
    await expect(row).toHaveCount(1);
    await expect(row).toContainText("Pending");
    await expect(row).toContainText("Kitchen");
  });

  // The Admin approves a loan on Loan requests, and the money reaches the customer.
  test("an Admin approves from Loan requests and the customer gets the money", async ({
    page,
    request,
  }) => {
    expectedResult(
      "the dialog asks 'Approve $10,000.00 for Approved Loan Customer?'; the row leaves Waiting and reads Approved under All; Checking +1000000",
    );
    const loanRequestsPage = new LoanRequestsPage(page);
    // A new customer asks for $10,000 over 24 months.
    await signUpCustomer(request, "Approved Loan Customer");
    const [checking] = (await moneyAccounts(request)).accounts;
    const loan = await requestLoan(request, checking.id, 1_000_000, 24, "Car");
    fact("loanId", loan.id);

    // The demo Admin approves it with a note.
    await signIn(page.request, DEMO.admin);
    await loanRequestsPage.goto();
    await loanRequestsPage.actionsButton(loan.id).click();
    await loanRequestsPage.approveMenuItem(loan.id).click();
    await expect(loanRequestsPage.decisionDialog).toContainText(
      "Approve $10,000.00 for Approved Loan Customer?",
    );
    await loanRequestsPage.noteInput.fill("Good history.");
    await loanRequestsPage.decisionConfirmButton.click();
    await expect(loanRequestsPage.decisionDialog).toHaveCount(0);

    // It leaves the Waiting list and shows as Approved under All.
    await expect(loanRequestsPage.row(loan.id)).toHaveCount(0);
    await loanRequestsPage.filterButton("all").click();
    await expect(loanRequestsPage.status(loan.id)).toContainText("Approved");
    expect(await balanceOf(request, checking.id)).toBe(
      checking.balanceCents + 1_000_000,
    );
  });

  // The demo customer sees their approved loan and its 24-month schedule, with no form.
  test("a demo customer sees their loan and its schedule", async ({ page }) => {
    expectedResult(
      "the demo note; no loan form; an Approved loan whose schedule has 24 rows ending $0.00",
    );
    const loansPage = new LoansPage(page);
    await signIn(page.request, DEMO.customer);
    await loansPage.goto();
    await expect(loansPage.demoNote).toBeVisible();
    await expect(loansPage.form).toHaveCount(0);
    // Open the first loan's schedule.
    const row = loansPage.allRows.first();
    await expect(row).toContainText("Approved");
    await loansPage.scheduleButtonIn(row).click();
    await expect(loansPage.allScheduleTableRows).toHaveCount(24);
    await expect(loansPage.scheduleTableBalance("24")).toHaveText("$0.00");
  });

  // Bill pay, Loans and the staff Loan requests page pass axe.
  test("the bill pay and loan pages pass an accessibility scan", async ({
    page,
  }) => {
    expectedResult(
      "no axe violations in the main area of /app/bank/bills, /app/bank/loans and /app/admin/loans",
    );
    const appShell = new AppShell(page);
    const loanRequestsPage = new LoanRequestsPage(page);
    // A new customer with a payee scans their two pages.
    await signUpCustomer(page.request, "Accessible Loan Customer");
    await addPayee(page.request);
    // Each page, and what it shows once its data has arrived (the scan reads
    // the filled page; no network-quiet guess).
    const pages: [string, string[][]][] = [
      [
        "/app/bank/bills",
        [
          ["payees-list"],
          ["pay-form"],
          ["sched-table", "sched-empty"],
          ["payments-table", "payments-empty"],
        ],
      ],
      ["/app/bank/loans", [["quote-monthly"], ["loans-table", "loans-empty"]]],
    ];
    for (const [path, parts] of pages) {
      await page.goto(path);
      await expect(appShell.heading).toBeVisible();
      await waitForTestIds(page, ...parts);
      const results = await new AxeBuilder({ page })
        .include('[data-testid="app-main"]')
        .analyze();
      expect(
        results.violations,
        `${path}: ${JSON.stringify(results.violations.map((v) => v.id))}`,
      ).toEqual([]);
    }
    // The demo Admin scans the staff page.
    await signIn(page.request, DEMO.admin);
    await loanRequestsPage.goto();
    await expect(appShell.heading).toBeVisible();
    await waitForTestIds(page, ["loan-requests-table", "loan-requests-empty"]);
    const results = await new AxeBuilder({ page })
      .include('[data-testid="app-main"]')
      .analyze();
    fact("violations", results.violations.length);
    expect(
      results.violations,
      JSON.stringify(results.violations.map((v) => v.id)),
    ).toEqual([]);
  });
});
