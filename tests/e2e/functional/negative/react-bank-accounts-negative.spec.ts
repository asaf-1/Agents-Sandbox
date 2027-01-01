// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people and password, sign in, sign up, a new email.
import {
  DEMO,
  signIn,
  signUpCustomer,
  uniqueEmail,
} from "../../../../framework/helpers/bank";
import { AdminUsersPage } from "../../../../framework/pom/back-office/AdminUsersPage";
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { EditProfilePage } from "../../../../framework/pom/you/EditProfilePage";
import { LoginPage } from "../../../../framework/pom/auth/LoginPage";
import { SignUpPage } from "../../../../framework/pom/auth/SignUpPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// The refusals of react-bank-accounts.spec.ts: one type of test per file.

// Sandbox Bank, phase 2a: sign-up, log-in, profile, settings and the staff
// page, through the browser. Tests that change data use their own new account.
test.describe("Sandbox Bank accounts (/app)", () => {
  // The sign-up form shows each field's error before sending anything, and
  // catches a mismatched password confirmation.
  test("sign-up checks the form before sending it", async ({ page }) => {
    expected(
      "an empty submit shows the name, email, password and terms errors; a mismatched confirmation shows 'The passwords don't match.' and stays on /app/signup",
    );
    const signUpPage = new SignUpPage(page);
    // Submit the empty form.
    await signUpPage.goto();
    await signUpPage.submitButton.click();
    await expect(signUpPage.error("fullName")).toBeVisible();
    await expect(signUpPage.error("email")).toBeVisible();
    await expect(signUpPage.error("password")).toBeVisible();
    await expect(signUpPage.acceptTermsError).toBeVisible();

    // Everything valid except the confirmation, so only that error remains.
    await signUpPage.field("fullName").fill("Mismatch Tester");
    await signUpPage.field("email").fill(uniqueEmail("mismatch"));
    await signUpPage.field("password").fill("practice123");
    await signUpPage.field("confirmPassword").fill("practice124");
    await signUpPage.acceptTermsCheckbox.check();
    await signUpPage.submitButton.click();
    await expect(signUpPage.error("confirmPassword")).toHaveText(
      "The passwords don't match.",
    );
    await expect(page).toHaveURL(/\/app\/signup$/);
  });

  // Signing up with an email already in use shows the server's message.
  test("sign-up refuses an email that already has an account", async ({
    page,
  }) => {
    expected("'An account with this email already exists.'");
    const signUpPage = new SignUpPage(page);
    // Sign up with the demo customer's email.
    await signUpPage.goto();
    await signUpPage.field("fullName").fill("Copy Cat");
    await signUpPage.field("email").fill(DEMO.customer);
    await signUpPage.field("password").fill("practice123");
    await signUpPage.field("confirmPassword").fill("practice123");
    await signUpPage.acceptTermsCheckbox.check();
    await signUpPage.submitButton.click();
    await expect(signUpPage.signupError).toHaveText(
      "An account with this email already exists.",
    );
  });

  // A wrong password on the log-in form shows an error.
  test("a wrong password shows an error", async ({ page }) => {
    expected("'Wrong email or password.'");
    const loginPage = new LoginPage(page);
    await loginPage.goto();
    await loginPage.emailInput.fill(DEMO.customer);
    await loginPage.passwordInput.fill("not-the-password1");
    await loginPage.submitButton.click();
    await expect(loginPage.error).toHaveText("Wrong email or password.");
  });

  // A phone number that isn't one is refused on the form.
  test("the profile form rejects a bad phone number", async ({ page }) => {
    expected("a phone error, and the page stays on /app/profile/edit");
    const editProfilePage = new EditProfilePage(page);
    await signUpCustomer(page.request);
    await editProfilePage.goto();
    await editProfilePage.field("phone").fill("call me maybe");
    await editProfilePage.saveButton.click();
    await expect(editProfilePage.error("phone")).toBeVisible();
    await expect(page).toHaveURL(/\/app\/profile\/edit$/);
  });

  // The demo customer's profile can't be changed.
  test("demo accounts are read-only", async ({ page }) => {
    expected("saving shows 'Demo accounts are read-only'");
    const editProfilePage = new EditProfilePage(page);
    await signIn(page.request, DEMO.customer);
    await editProfilePage.goto();
    await editProfilePage.field("city").fill("Oakland");
    await editProfilePage.saveButton.click();
    await expect(editProfilePage.editProfileError).toContainText(
      "Demo accounts are read-only",
    );
  });

  // A customer is refused the staff user page and has no link to it.
  test("customers can't open Bank users", async ({ page }) => {
    expected("admin-forbidden visible; no Bank users link in the sidebar");
    const adminUsersPage = new AdminUsersPage(page);
    const appShell = new AppShell(page);
    await signIn(page.request, DEMO.customer);
    await adminUsersPage.goto();
    await expect(adminUsersPage.forbidden).toBeVisible();
    await expect(appShell.bankUsersLink).toHaveCount(0);
  });

  // Support sees the user list with a read-only note and no change buttons.
  test("Support sees Bank users, read-only", async ({ page }) => {
    expected(
      "the users table, the read-only note, no toggle buttons, and the Bank users link",
    );
    const adminUsersPage = new AdminUsersPage(page);
    const appShell = new AppShell(page);
    await signIn(page.request, DEMO.support);
    await adminUsersPage.goto();
    await expect(adminUsersPage.usersTable).toBeVisible();
    await expect(adminUsersPage.readonlyNote).toBeVisible();
    await expect(adminUsersPage.allToggleMenuItems).toHaveCount(0);
    await expect(appShell.bankUsersLink).toBeVisible();
  });

  // An Admin locks a customer from the staff page, and that customer's log-in is refused.
  test("an Admin can lock an account, which then can't log in", async ({
    page,
    request,
  }) => {
    expected("the customer's status reads Locked; their log-in answers 403");
    const bankApi = new BankApi(request);
    const adminUsersPage = new AdminUsersPage(page);
    // A new customer, and the demo Admin on the staff page.
    const victim = await signUpCustomer(request, "Lockable Customer");
    await signIn(page.request, DEMO.admin);
    await adminUsersPage.goto();
    // Find the customer and lock them.
    await adminUsersPage.searchInput.fill(victim.email);
    await adminUsersPage.actionsButton(victim.id).click();
    await adminUsersPage.toggleMenuItem(victim.id).click();
    await expect(adminUsersPage.status(victim.id)).toHaveText("Locked");

    // Their log-in is now refused.
    const login = await bankApi.people.bankLogin({
      data: { email: victim.email, password: "practice123" },
    });
    expect(login.status()).toBe(403);
  });
});
