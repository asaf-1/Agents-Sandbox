// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The test password, a new email, and money the way the pages print it. None of
// them calls anything.
import { PASSWORD, uniqueEmail, usd } from "../../../../framework/helpers/bank";
// Forms, accounts and staff, all through the page.
import {
  accountsOnPage,
  centsOf,
  findOnBankUsers,
  logOutWithMenu,
  signInStaffWithForm,
  signInWithForm,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { AdminUsersPage } from "../../../../framework/pom/back-office/AdminUsersPage";
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { LoginPage } from "../../../../framework/pom/auth/LoginPage";
import { ProfilePage } from "../../../../framework/pom/you/ProfilePage";
import { SignInPrompt } from "../../../../framework/pom/shell/SignInPrompt";
import { SignUpPage } from "../../../../framework/pom/auth/SignUpPage";
import { TransferPage } from "../../../../framework/pom/money/TransferPage";

// A new person at Sandbox Bank, from the first click to coming back another day,
// used only through the page (Asaf, 2026-12-20: "the create new user e2e
// workflow and other scenarios"). The same is tested in the bank's phone app
// (tests/mobile/functional/positive/new-user.spec.ts), on the test runner's website
// (tests/runner/functional/positive/runner-new-user.spec.ts) and in its app
// (tests/mobile-runner/functional/positive/new-user.spec.ts). Each field's own rules are in
// react-bank-accounts.spec.ts and react-bank-profile-form.spec.ts.

test.describe("A new customer (UI only)", { tag: "@ui-only" }, () => {
  // The whole way: the account is made, used, left, and found again as it was.
  test("signs up, moves money, logs out, and finds everything as they left it", async ({
    page,
  }) => {
    expected(
      "two accounts of their own with money in them; $120.40 from Checking to Savings; after a reload still signed in; after logging out the Bank page asks to log in, a wrong password is refused, and the right one shows the same two balances",
    );
    const bankPage = new BankPage(page);
    const loginPage = new LoginPage(page);
    const profilePage = new ProfilePage(page);
    const signInPrompt = new SignInPrompt(page);
    const transferPage = new TransferPage(page);
    const email = await test.step("sign up with the form", () =>
      signUpWithForm(page, "Nora Newcomer"));

    const [checking, savings] =
      await test.step("the Bank page shows two funded accounts", () =>
        accountsOnPage(page));
    expect(checking.name, "the first account").toContain("Checking");
    expect(savings.name, "the second account").toContain("Savings");
    expect(centsOf(checking.balance), "Checking has money").toBeGreaterThan(0);
    expect(centsOf(savings.balance), "Savings has money").toBeGreaterThan(0);

    const after = [
      usd(centsOf(checking.balance) - 12_040),
      usd(centsOf(savings.balance) + 12_040),
    ];
    await test.step("move $120.40 to Savings", async () => {
      await bankPage.accountTransferLink(checking.id).click();
      await transferPage.toAccountSelect.selectOption(savings.id);
      await transferPage.amountInput.fill("120.40");
      await transferPage.reviewButton.click();
      await transferPage.confirmButton.click();
      await expect(
        transferPage.receiptAmount,
        "the receipt shows the amount",
      ).toHaveText("$120.40");
    });

    // Both balances on the Bank page, which must say the same every time.
    const showsBoth = async (when: string) => {
      const balances = (await accountsOnPage(page)).map((one) => one.balance);
      expect(balances, `both balances ${when}`).toEqual(after);
    };
    await test.step("still signed in after a reload", async () => {
      await showsBoth("after the transfer");
      await page.reload();
      await showsBoth("after a reload");
    });

    await test.step("log out: the Bank page asks to log in", async () => {
      await logOutWithMenu(page);
      await bankPage.goto();
      await expect(
        signInPrompt.prompt,
        "nobody sees the accounts now",
      ).toBeVisible();
    });
    await test.step("a wrong password is refused", async () => {
      await loginPage.goto();
      await loginPage.emailInput.fill(email);
      await loginPage.passwordInput.fill(`${PASSWORD}-wrong`);
      await loginPage.submitButton.click();
      await expect(loginPage.error, "the page says why").toHaveText(
        "Wrong email or password.",
      );
    });
    await test.step("log in again: everything is as it was", async () => {
      await signInWithForm(page, email);
      await expect(profilePage.name).toHaveText("Nora Newcomer");
      await showsBoth("after logging in again");
    });
  });

  // A double click is how many people press a button; the bank's staff then see
  // one new customer, not two.
  test("a double click on Create account makes one account, and the bank's staff see it", async ({
    page,
  }) => {
    expected(
      "after a double click the profile welcomes them with no error; Support finds exactly one row for the email on Bank users, a customer",
    );
    const adminUsersPage = new AdminUsersPage(page);
    const profilePage = new ProfilePage(page);
    const signUpPage = new SignUpPage(page);
    const email = uniqueEmail("double-click");
    fact("email", email);
    await test.step("fill the form and double-click Create account", async () => {
      await signUpPage.goto();
      await signUpPage.field("fullName").fill("Nora Twice");
      await signUpPage.field("email").fill(email);
      await signUpPage.field("password").fill(PASSWORD);
      await signUpPage.field("confirmPassword").fill(PASSWORD);
      await signUpPage.acceptTermsCheckbox.check();
      await signUpPage.submitButton.dblclick();
      await expect(
        profilePage.welcome,
        "the new customer is welcomed",
      ).toBeVisible();
    });
    await test.step("Support finds one new customer", async () => {
      await logOutWithMenu(page);
      await signInStaffWithForm(page);
      const id = await findOnBankUsers(page, email);
      await expect(
        adminUsersPage.row(id),
        "with the name from the form",
      ).toContainText("Nora Twice");
    });
  });
});
