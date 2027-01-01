// Reads a downloaded file from disk.
import { readFile } from "node:fs/promises";
// axe-core's Playwright runner, which checks a page for accessibility problems.
import AxeBuilder from "@axe-core/playwright";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, accounts, deposits, sign-in and sign up.
import {
  addFunds,
  balanceOf,
  DEMO,
  moneyAccounts,
  PASSWORD,
  signIn,
  signUpCustomer,
  uniqueEmail,
  usd,
} from "../../../../framework/helpers/bank";
// Waits for what a page shows once its data has arrived.
import { waitForTestIds } from "../../../../framework/helpers/pageLoaded";
// The page objects of the screens used here, shared with the other tests.
import { AdminUsersPage } from "../../../../framework/pom/back-office/AdminUsersPage";
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { BankAccountPage } from "../../../../framework/pom/money/BankAccountPage";
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { MoneyDialogs } from "../../../../framework/pom/money/MoneyDialogs";
import { SignUpPage } from "../../../../framework/pom/auth/SignUpPage";
import { TransferPage } from "../../../../framework/pom/money/TransferPage";

// Sandbox Bank money in the React app (/app/bank...). Each test signs up its
// own customer through page.request, which shares the page's cookies, so the
// browser is signed in as that customer and nothing is shared between tests.

test.describe("Sandbox Bank money (/app/bank)", () => {
  // The Bank page shows the customer's two accounts, their total, and the
  // opening deposit.
  test("the Bank page shows a new customer's accounts and total", async ({
    page,
  }) => {
    expected(
      "heading Bank; the total and each balance as money; the Checking number; Bank marked current; 'Opening deposit' in the activity",
    );
    const appShell = new AppShell(page);
    const bankPage = new BankPage(page);
    // A new customer and their two accounts.
    await signUpCustomer(page.request, "Overview Customer");
    const [checking, savings] = (await moneyAccounts(page.request)).accounts;
    fact("checking", `${checking.number} ${checking.balanceCents}`);
    fact("savings", `${savings.number} ${savings.balanceCents}`);

    await bankPage.goto();
    await expect(appShell.heading).toHaveText("Bank");
    // The total and each balance.
    await expect(bankPage.total).toHaveText(
      usd(checking.balanceCents + savings.balanceCents),
    );
    await expect(bankPage.balance(checking.id)).toHaveText(
      usd(checking.balanceCents),
    );
    await expect(bankPage.balance(savings.id)).toHaveText(
      usd(savings.balanceCents),
    );
    await expect(bankPage.number(checking.id)).toHaveText(checking.number);
    // The sidebar marks Bank, and the activity has the opening deposit.
    await expect(appShell.bankLink).toHaveAttribute("aria-current", "page");
    await expect(bankPage.activityTable).toContainText("Opening deposit");
  });

  // Add funds refuses more than $1,000,000, and the $1,000 quick button adds that much.
  test("Add funds raises the balance, up to $1,000,000 at a time", async ({
    page,
  }) => {
    expected(
      "$1,000,000.01 refused naming $1,000,000; the $1,000 button closes the dialog and raises Checking and the total by 100000",
    );
    const bankPage = new BankPage(page);
    const moneyDialogs = new MoneyDialogs(page);
    // A new customer on the Bank page.
    await signUpCustomer(page.request, "Adding Customer");
    const opened = await moneyAccounts(page.request);
    const [checking] = opened.accounts;
    const total = opened.totalCents;
    fact("checking", checking.id);
    fact("total", total);
    await bankPage.goto();

    // A cent over the cap is refused.
    await moneyDialogs.accountAddFundsButton(checking.id).click();
    await moneyDialogs.addFundsAmountInput.fill("1000000.01");
    await moneyDialogs.addFundsSubmitButton.click();
    await expect(moneyDialogs.addFundsAmountError).toContainText("$1,000,000");

    // The $1,000 quick button works.
    await moneyDialogs.addFundsQuickButton("1000").click();
    await moneyDialogs.addFundsSubmitButton.click();
    await expect(moneyDialogs.addFundsDialog).toHaveCount(0);
    await expect(bankPage.balance(checking.id)).toHaveText(
      usd(checking.balanceCents + 100_000),
    );
    await expect(bankPage.total).toHaveText(usd(total + 100_000));
  });

  // A new savings account with a name and $500 appears, and the total rises.
  test("open an account with a starting amount", async ({ page }) => {
    expected(
      "3 account cards, the last 'Holiday fund' with $500.00; the total up by 50000",
    );
    const bankPage = new BankPage(page);
    const moneyDialogs = new MoneyDialogs(page);
    // A new customer on the Bank page.
    await signUpCustomer(page.request, "Opening Customer");
    const { totalCents } = await moneyAccounts(page.request);
    fact("total", totalCents);
    await bankPage.goto();

    // Open "Holiday fund" with $500.
    await moneyDialogs.bankOpenAccountButton.click();
    await moneyDialogs.accountKindSelect.selectOption("savings");
    await moneyDialogs.accountNameInput.fill("Holiday fund");
    await moneyDialogs.accountAmountInput.fill("500");
    await moneyDialogs.accountSubmitButton.click();
    await expect(moneyDialogs.accountDialog).toHaveCount(0);

    // A third card, and a higher total.
    const cards = bankPage.allAccountCards;
    await expect(cards).toHaveCount(3);
    await expect(cards.last()).toContainText("Holiday fund");
    await expect(cards.last()).toContainText("$500.00");
    await expect(bankPage.total).toHaveText(usd(totalCents + 50_000));
  });

  // A transfer runs from the form to a review to a receipt, and both balances change.
  test("a transfer goes form, review, receipt, and the balances follow", async ({
    page,
  }) => {
    expected(
      "the review shows $1,250.50 to Savings with the memo; the receipt shows the amount and new balance; the Bank page shows Checking -125050, Savings +125050 and the memo",
    );
    const bankPage = new BankPage(page);
    const transferPage = new TransferPage(page);
    // A new customer starts a transfer from Checking's card.
    await signUpCustomer(page.request, "Transfer Customer");
    const [checking, savings] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.id);
    fact("savings", savings.id);
    await bankPage.goto();

    await bankPage.accountTransferLink(checking.id).click();
    await expect(page).toHaveURL(/\/app\/bank\/transfer\?from=/);
    await expect(transferPage.fromSelect).toHaveValue(checking.id);
    // $1,250.50 to Savings, memo "Holiday fund".
    await transferPage.toAccountSelect.selectOption(savings.id);
    await transferPage.amountInput.fill("1,250.50");
    await transferPage.memoInput.fill("Holiday fund");
    await transferPage.reviewButton.click();

    // The review.
    await expect(transferPage.summaryAmount).toHaveText("$1,250.50");
    await expect(transferPage.summaryTo).toContainText(savings.number);
    await expect(transferPage.summaryMemo).toHaveText("Holiday fund");
    await transferPage.confirmButton.click();

    // The receipt.
    await expect(transferPage.receipt).toBeVisible();
    await expect(transferPage.receiptAmount).toHaveText("$1,250.50");
    await expect(transferPage.receiptFromBalance).toHaveText(
      usd(checking.balanceCents - 125_050),
    );

    // Back on the Bank page, both balances moved.
    await transferPage.doneLink.click();
    await expect(bankPage.balance(checking.id)).toHaveText(
      usd(checking.balanceCents - 125_050),
    );
    await expect(bankPage.balance(savings.id)).toHaveText(
      usd(savings.balanceCents + 125_050),
    );
    await expect(bankPage.activityTable).toContainText("Holiday fund");
  });

  // Money can go to another customer's account number; a malformed number is refused first.
  test("send money to another customer by account number", async ({
    page,
    request,
  }) => {
    expected(
      "'PB-123' refused; to the real number the receipt names it and the recipient is up by 7500",
    );
    const transferPage = new TransferPage(page);
    // The sender in the browser, the recipient through `request`.
    await signUpCustomer(page.request, "Paying Customer");
    await signUpCustomer(request, "Paid Customer");
    const [theirs] = (await moneyAccounts(request)).accounts;
    fact("theirs", theirs.number);
    await transferPage.goto();

    // A number that is too short.
    await transferPage.toOtherButton.click();
    await transferPage.toNumberInput.fill("PB-123");
    await transferPage.amountInput.fill("75");
    await transferPage.reviewButton.click();
    await expect(transferPage.toNumberError).toBeVisible();

    // The real number: sent.
    await transferPage.toNumberInput.fill(theirs.number);
    await transferPage.reviewButton.click();
    await transferPage.confirmButton.click();
    await expect(transferPage.receiptTo).toHaveText(theirs.number);
    expect(await balanceOf(request, theirs.id)).toBe(
      theirs.balanceCents + 7_500,
    );
  });

  // The account history pages 20 at a time and filters by amount and type.
  test("history filters by type and amount, and pages through 20 at a time", async ({
    page,
  }) => {
    expected(
      "22 transactions, 20 on page 1 of 2 and 2 on page 2; $10-$15 is 6 with no pager; type out is empty; 'ten' shows an error",
    );
    const bankAccountPage = new BankAccountPage(page);
    // A new customer with 21 small deposits.
    await signUpCustomer(page.request, "History Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.id);
    for (let dollars = 1; dollars <= 21; dollars += 1) {
      await addFunds(page.request, checking.id, dollars * 100);
    }
    await bankAccountPage.goto(checking.id);

    // Two pages: 20 rows, then 2.
    await expect(bankAccountPage.count).toContainText("22 transactions");
    const rows = bankAccountPage.allRows;
    await expect(rows).toHaveCount(20);
    await expect(bankAccountPage.historyPage).toHaveText("Page 1 of 2");
    await bankAccountPage.nextButton.click();
    await expect(bankAccountPage.historyPage).toHaveText("Page 2 of 2");
    await expect(rows).toHaveCount(2);

    // $10 to $15: six rows, one page.
    await bankAccountPage.minInput.fill("10.00");
    await bankAccountPage.maxInput.fill("15");
    await bankAccountPage.applyButton.click();
    await expect(bankAccountPage.count).toContainText("6 transactions");
    await expect(bankAccountPage.pager).toHaveCount(0);

    // Only outgoing: none.
    await bankAccountPage.clearButton.click();
    await bankAccountPage.typeSelect.selectOption("out");
    await bankAccountPage.applyButton.click();
    await expect(bankAccountPage.empty).toBeVisible();

    // A word where an amount should be.
    await bankAccountPage.minInput.fill("ten");
    await bankAccountPage.applyButton.click();
    await expect(bankAccountPage.minError).toBeVisible();
  });

  // The statement downloads as a CSV named after the account, and its rows
  // and total are right.
  test("download the CSV statement", async ({ page }) => {
    expected(
      "a statement-<number>-*.csv with the header, the $42 deposit row with its balance, and the closing Total",
    );
    const bankAccountPage = new BankAccountPage(page);
    // A new customer with a $42 deposit, on their account page.
    await signUpCustomer(page.request, "Download Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.number);
    await addFunds(page.request, checking.id, 4_200);
    await bankAccountPage.goto(checking.id);

    // Click Download and catch the file.
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      bankAccountPage.statementDownloadLink.click(),
    ]);
    expect(download.suggestedFilename()).toMatch(
      new RegExp(`^statement-${checking.number}-.+\\.csv$`),
    );
    // Its header, the deposit row and the total.
    const csv = await readFile(await download.path(), "utf8");
    expect(csv).toContain("Date (UTC),Description,Memo,Type,Amount,Balance");
    expect(csv).toContain(
      `Added funds,,deposit,42.00,${((checking.balanceCents + 4_200) / 100).toFixed(2)}`,
    );
    const closing = ((checking.balanceCents + 4_200) / 100).toFixed(2);
    fact("closing", closing);
    expect(csv).toMatch(new RegExp(`Total,,,,${closing},\r\n$`));
  });

  // The Sign up link on the demo note leads to a new account and straight
  // back to a working transfer form.
  test("the demo note's Sign up leads to your own transfer form", async ({
    page,
  }) => {
    expected(
      "sign-up with ?next=; after signing up, /app/bank/transfer with the form, from an account holding the new balance",
    );
    const signUpPage = new SignUpPage(page);
    const transferPage = new TransferPage(page);
    // From the demo transfer page, follow Sign up.
    await signIn(page.request, DEMO.customer);
    await transferPage.goto();
    await transferPage.demoSignupLink.click();
    await expect(page).toHaveURL(/\/app\/signup\?next=/);

    // Sign up as a new customer.
    await signUpPage.field("fullName").fill("Converted Customer");
    await signUpPage.field("email").fill(uniqueEmail("converted"));
    await signUpPage.field("password").fill(PASSWORD);
    await signUpPage.field("confirmPassword").fill(PASSWORD);
    await signUpPage.acceptTermsCheckbox.check();
    await signUpPage.submitButton.click();

    // Back on the transfer form, from their own account.
    await expect(page).toHaveURL(/\/app\/bank\/transfer$/);
    await expect(transferPage.form).toBeVisible();
    const [own] = (await moneyAccounts(page.request)).accounts;
    fact("own", own.id);
    await expect(transferPage.fromSelect).toContainText(usd(own.balanceCents));
  });

  // Support opens a customer's profile from the ⋯ menu (and can't change it).
  test("Bank users: staff open a customer's profile from the ⋯ menu", async ({
    page,
    request,
  }) => {
    expected(
      "the menu says 'Only an Admin' with no toggle; the profile dialog shows the name, 2 accounts and the Checking balance",
    );
    const adminUsersPage = new AdminUsersPage(page);
    // A new customer, and the demo Support person on the staff page.
    const customer = await signUpCustomer(request, "Profiled Customer");
    const [theirChecking] = (await moneyAccounts(request)).accounts;
    await signIn(page.request, DEMO.support);
    await adminUsersPage.goto();
    await adminUsersPage.searchInput.fill(customer.email);

    // The ⋯ menu: no change for Support, only View.
    await adminUsersPage.actionsButton(customer.id).click();
    await expect(adminUsersPage.menuNote(customer.id)).toContainText(
      "Only an Admin",
    );
    await expect(adminUsersPage.toggleMenuItem(customer.id)).toHaveCount(0);
    await adminUsersPage.viewMenuItem(customer.id).click();

    // The profile dialog.
    const dialog = adminUsersPage.bankUserDialog;
    await expect(dialog).toContainText("Profiled Customer");
    await expect(adminUsersPage.allBankUserAccounts).toHaveCount(2);
    await expect(dialog).toContainText(usd(theirChecking.balanceCents));
  });

  // The Admin changes a customer's role to Support from the ⋯ menu.
  test("Bank users: an Admin changes a role from the ⋯ menu", async ({
    page,
    request,
  }) => {
    expected("the role dialog closes and the badge reads Support");
    const adminUsersPage = new AdminUsersPage(page);
    // A new customer, and the demo Admin on the staff page.
    const customer = await signUpCustomer(request, "Promoted Customer");
    await signIn(page.request, DEMO.admin);
    await adminUsersPage.goto();
    await adminUsersPage.searchInput.fill(customer.email);

    // Change role to Support.
    await adminUsersPage.actionsButton(customer.id).click();
    await adminUsersPage.changeRoleMenuItem(customer.id).click();
    await adminUsersPage.roleSelect(customer.id).selectOption("support");
    await adminUsersPage.roleSaveButton.click();
    await expect(adminUsersPage.roleDialog).toHaveCount(0);
    await expect(adminUsersPage.roleBadge(customer.id)).toHaveText("Support");
  });

  // The Bank, account and transfer pages pass axe.
  test("the bank pages pass an accessibility scan", async ({ page }) => {
    expected(
      "no axe violations in the main area of /app/bank, the account page and /app/bank/transfer",
    );
    const appShell = new AppShell(page);
    await signUpCustomer(page.request, "Accessible Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    // Each page, and what it shows once its data has arrived (the scan reads
    // the filled page; no network-quiet guess).
    const pages: [string, string[][]][] = [
      ["/app/bank", [["bank-total"], ["bank-activity", "bank-activity-empty"]]],
      [
        `/app/bank/accounts/${checking.id}`,
        [["account-balance"], ["history-table", "history-empty"]],
      ],
      ["/app/bank/transfer", [["transfer-form"]]],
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
  });
});
