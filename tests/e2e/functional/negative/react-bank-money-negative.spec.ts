// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, accounts, deposits, sign-in and sign up.
import {
  DEMO,
  moneyAccounts,
  signIn,
  signUpCustomer,
  usd,
} from "../../../../framework/helpers/bank";
import { BankAccountPage } from "../../../../framework/pom/money/BankAccountPage";
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { MoneyDialogs } from "../../../../framework/pom/money/MoneyDialogs";
import { SignInPrompt } from "../../../../framework/pom/shell/SignInPrompt";
import { TransferPage } from "../../../../framework/pom/money/TransferPage";

// The refusals of react-bank-money.spec.ts: one type of test per file.

// Sandbox Bank money in the React app (/app/bank...). Each test signs up its
// own customer through page.request, which shares the page's cookies, so the
// browser is signed in as that customer and nothing is shared between tests.

test.describe("Sandbox Bank money (/app/bank)", () => {
  // The transfer form refuses zero, negative, three-decimal and over-balance amounts.
  test("the transfer form checks the amount against the balance", async ({
    page,
  }) => {
    expected(
      "0 and -5 'above zero'; 12.345 'like 250.00'; a cent over 'Checking holds <balance>'; no summary",
    );
    const transferPage = new TransferPage(page);
    // A new customer on the transfer form, sending to Savings.
    await signUpCustomer(page.request, "Checked Customer");
    const [, savings] = (await moneyAccounts(page.request)).accounts;
    await transferPage.goto();

    await transferPage.toAccountSelect.selectOption(savings.id);
    const [checking] = (await moneyAccounts(page.request)).accounts;
    // A cent more than Checking actually holds, whatever that is.
    const overBalance = ((checking.balanceCents + 1) / 100).toFixed(2);
    fact("balance", checking.balanceCents);
    // Each bad amount, with the words its error must contain.
    for (const [amount, message] of [
      ["0", "above zero"],
      ["-5", "above zero"],
      ["12.345", "like 250.00"],
      [overBalance, `Checking holds ${usd(checking.balanceCents)}`],
    ]) {
      await transferPage.amountInput.fill(amount);
      await transferPage.reviewButton.click();
      await expect(transferPage.amountError).toContainText(message);
    }
    await expect(transferPage.summary).toHaveCount(0);
  });

  // A number nobody has: the server's message shows, and Back keeps what was typed.
  test("a transfer to an unknown account number shows the server's answer", async ({
    page,
  }) => {
    expected(
      "'There's no account with that number.'; Back keeps PB-0000-0000 in the field",
    );
    const transferPage = new TransferPage(page);
    await signUpCustomer(page.request, "Mistyping Customer");
    await transferPage.goto();
    // $10 to PB-0000-0000.
    await transferPage.toOtherButton.click();
    await transferPage.toNumberInput.fill("PB-0000-0000");
    await transferPage.amountInput.fill("10");
    await transferPage.reviewButton.click();
    await transferPage.confirmButton.click();
    await expect(transferPage.error).toHaveText(
      "There's no account with that number.",
    );
    // Back to the form, the number still filled in.
    await transferPage.backButton.click();
    await expect(transferPage.toNumberInput).toHaveValue("PB-0000-0000");
  });

  // The demo customer can look around but has no money buttons.
  test("a demo customer can browse but not move money", async ({ page }) => {
    expected(
      "the demo note, 2 account cards, no add-funds or transfer buttons, a sign-up link; the first account PB-1000-0001 with history; the transfer page shows a note, no form",
    );
    const bankAccountPage = new BankAccountPage(page);
    const bankPage = new BankPage(page);
    const moneyDialogs = new MoneyDialogs(page);
    const transferPage = new TransferPage(page);
    // The Bank page as the demo customer.
    await signIn(page.request, DEMO.customer);
    await bankPage.goto();
    await expect(bankPage.demoNote).toBeVisible();
    await expect(bankPage.allAccountCards).toHaveCount(2);
    await expect(moneyDialogs.allAccountAddFundsButtons).toHaveCount(0);
    await expect(bankPage.transferLink).toHaveCount(0);
    await expect(bankPage.demoSignupLink).toBeVisible();

    // The first account's page.
    await bankPage.allViewLinks.first().click();
    await expect(bankAccountPage.number).toHaveText("PB-1000-0001");
    await expect(bankAccountPage.table).toBeVisible();

    // The transfer page.
    await transferPage.goto();
    await expect(transferPage.demoNote).toBeVisible();
    await expect(transferPage.form).toHaveCount(0);
  });

  // Signed out, the Bank and Transfer pages ask to log in.
  test("signed-out visitors are asked to log in", async ({ page }) => {
    expected("the sign-in prompt on /app/bank and /app/bank/transfer");
    const signInPrompt = new SignInPrompt(page);
    for (const path of ["/app/bank", "/app/bank/transfer"]) {
      await page.goto(path);
      await expect(signInPrompt.prompt).toBeVisible();
    }
  });

  // Another customer's account page says "not found" and shows no balance.
  test("another customer's account page says it doesn't exist", async ({
    page,
    request,
  }) => {
    expected("account-not-found shown, no balance");
    const bankAccountPage = new BankAccountPage(page);
    // The browser's customer opens another customer's account page.
    await signUpCustomer(page.request, "Nosy Customer");
    await signUpCustomer(request, "Hidden Customer");
    const [theirs] = (await moneyAccounts(request)).accounts;
    fact("theirs", theirs.id);
    await bankAccountPage.goto(theirs.id);
    await expect(bankAccountPage.notFound).toBeVisible();
    await expect(bankAccountPage.balance).toHaveCount(0);
  });
});
