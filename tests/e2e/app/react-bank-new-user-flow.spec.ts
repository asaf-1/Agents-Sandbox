// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The test password, a new email, and money the way the pages print it. None of
// them calls anything.
import { PASSWORD, uniqueEmail, usd } from "../../../framework/helpers/bank";
// Forms, accounts and staff, all through the page.
import {
  accountsOnPage,
  centsOf,
  findOnBankUsers,
  logOutWithMenu,
  signInStaffWithForm,
  signInWithForm,
  signUpWithForm,
} from "../../../framework/helpers/bankUi";

// A new person at Sandbox Bank, from the first click to coming back another day,
// used only through the page (Asaf, 2026-12-20: "the create new user e2e
// workflow and other scenarios"). The same is tested in the bank's phone app
// (tests/mobile/new-user.spec.ts), on the test runner's website
// (tests/runner/runner-new-user.spec.ts) and in its app
// (tests/mobile-runner/new-user.spec.ts). Each field's own rules are in
// react-bank-accounts.spec.ts and react-bank-profile-form.spec.ts.

test.describe("A new customer (UI only)", { tag: "@ui-only" }, () => {
  // The whole way: the account is made, used, left, and found again as it was.
  test("signs up, moves money, logs out, and finds everything as they left it", async ({
    page,
  }) => {
    expected(
      "two accounts of their own with money in them; $120.40 from Checking to Savings; after a reload still signed in; after logging out the Bank page asks to log in, a wrong password is refused, and the right one shows the same two balances",
    );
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
      await page.getByTestId(`account-transfer-${checking.id}`).click();
      await page.getByTestId("transfer-to-account").selectOption(savings.id);
      await page.getByTestId("transfer-amount").fill("120.40");
      await page.getByTestId("transfer-review").click();
      await page.getByTestId("transfer-confirm").click();
      await expect(
        page.getByTestId("receipt-amount"),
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
      await page.goto("/app/bank");
      await expect(
        page.getByTestId("signin-prompt"),
        "nobody sees the accounts now",
      ).toBeVisible();
    });
    await test.step("a wrong password is refused", async () => {
      await page.goto("/app/login");
      await page.getByTestId("login-email").fill(email);
      await page.getByTestId("login-password").fill(`${PASSWORD}-wrong`);
      await page.getByTestId("login-submit").click();
      await expect(
        page.getByTestId("login-error"),
        "the page says why",
      ).toHaveText("Wrong email or password.");
    });
    await test.step("log in again: everything is as it was", async () => {
      await signInWithForm(page, email);
      await expect(page.getByTestId("profile-name")).toHaveText(
        "Nora Newcomer",
      );
      await showsBoth("after logging in again");
    });
  });

  // People get forms wrong: every mistake at once, then fixed one at a time on
  // the same form, until it goes through.
  test("gets every field wrong, fixes them one by one on the same form, and gets in", async ({
    page,
  }) => {
    expected(
      "a one-letter name, 'nora@', 'short1', another confirmation and no terms: five messages, still on Sign up; each fix takes its own message away; an email in capitals with spaces round it is taken as the plain one",
    );
    const email = uniqueEmail("wrong-form");
    fact("email", email);
    const error = (field: string) => page.getByTestId(`signup-${field}-error`);
    const fields = [
      { name: "fullName", wrong: "N", right: "Nora Careful" },
      { name: "email", wrong: "nora@", right: `  ${email.toUpperCase()} ` },
      { name: "password", wrong: "short1", right: PASSWORD },
      { name: "confirmPassword", wrong: "other", right: PASSWORD },
    ];

    await page.goto("/app/signup");
    await test.step("send it with every field wrong", async () => {
      for (const { name, wrong } of fields) {
        await page.getByTestId(`signup-${name}`).fill(wrong);
      }
      await page.getByTestId("signup-submit").click();
      for (const name of ["fullName", "email", "password", "acceptTerms"]) {
        await expect(error(name), `${name} has its message`).toBeVisible();
      }
      await expect(page, "nothing was sent").toHaveURL(/\/app\/signup$/);
    });
    for (const { name, right } of fields) {
      await test.step(`fix ${name}`, async () => {
        await page.getByTestId(`signup-${name}`).fill(right);
        await expect(error(name), `${name}'s message is gone`).toBeHidden();
      });
    }
    await test.step("only the terms are left, then it goes through", async () => {
      await page.getByTestId("signup-submit").click();
      await expect(
        error("acceptTerms"),
        "the terms are still missing",
      ).toBeVisible();
      await page.getByTestId("signup-acceptTerms").check();
      await page.getByTestId("signup-submit").click();
      await expect(
        page.getByTestId("profile-email"),
        "signed in, with the email in its plain form",
      ).toHaveText(email);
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
    const email = uniqueEmail("double-click");
    fact("email", email);
    await test.step("fill the form and double-click Create account", async () => {
      await page.goto("/app/signup");
      await page.getByTestId("signup-fullName").fill("Nora Twice");
      await page.getByTestId("signup-email").fill(email);
      await page.getByTestId("signup-password").fill(PASSWORD);
      await page.getByTestId("signup-confirmPassword").fill(PASSWORD);
      await page.getByTestId("signup-acceptTerms").check();
      await page.getByTestId("signup-submit").dblclick();
      await expect(
        page.getByTestId("profile-welcome"),
        "the new customer is welcomed",
      ).toBeVisible();
    });
    await test.step("Support finds one new customer", async () => {
      await logOutWithMenu(page);
      await signInStaffWithForm(page);
      const id = await findOnBankUsers(page, email);
      await expect(
        page.getByTestId(`admin-row-${id}`),
        "with the name from the form",
      ).toContainText("Nora Twice");
    });
  });
});
