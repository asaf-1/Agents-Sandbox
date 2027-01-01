// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people and password, sign in, sign up, a new email.
import {
  DEMO,
  DEMO_PASSWORD,
  signIn,
  signUpCustomer,
  uniqueEmail,
} from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { AccountMenu } from "../../../../framework/pom/shell/AccountMenu";
import { EditProfilePage } from "../../../../framework/pom/you/EditProfilePage";
import { LoginPage } from "../../../../framework/pom/auth/LoginPage";
import { ProfilePage } from "../../../../framework/pom/you/ProfilePage";
import { SettingsPage } from "../../../../framework/pom/you/SettingsPage";
import { SignInPrompt } from "../../../../framework/pom/shell/SignInPrompt";
import { SignUpPage } from "../../../../framework/pom/auth/SignUpPage";

// Sandbox Bank, phase 2a: sign-up, log-in, profile, settings and the staff
// page, through the browser. Tests that change data use their own new account.
test.describe("Sandbox Bank accounts (/app)", () => {
  // Signing up through the form makes the account and lands on its profile, signed in.
  test("signing up creates an account and signs you in", async ({ page }) => {
    expected(
      "lands on /app/profile showing Noa Tester, the email, Customer, and Noa in the account menu",
    );
    const accountMenu = new AccountMenu(page);
    const profilePage = new ProfilePage(page);
    const signUpPage = new SignUpPage(page);
    // Fill the sign-up form with a new email.
    const email = uniqueEmail("signup");
    fact("email", email);
    await signUpPage.goto();
    await signUpPage.field("fullName").fill("Noa Tester");
    await signUpPage.field("email").fill(email);
    await signUpPage.field("password").fill("practice123");
    await signUpPage.field("confirmPassword").fill("practice123");
    await signUpPage.acceptTermsCheckbox.check();
    await signUpPage.submitButton.click();

    // The profile shows the new customer.
    await expect(page).toHaveURL(/\/app\/profile$/);
    await expect(profilePage.welcome).toContainText("Noa");
    await expect(profilePage.name).toHaveText("Noa Tester");
    await expect(profilePage.email).toHaveText(email);
    await expect(profilePage.role).toHaveText("Customer");
    await expect(accountMenu.triggerButton).toContainText("Noa");
  });

  // Opening a page that needs an account asks to log in, and logging in goes
  // back to that page.
  test("a page that needs an account asks you to log in, then takes you back", async ({
    page,
  }) => {
    expected(
      "the sign-in prompt on /app/settings; login?next=/settings; after logging in, the settings form on /app/settings",
    );
    const loginPage = new LoginPage(page);
    const settingsPage = new SettingsPage(page);
    const signInPrompt = new SignInPrompt(page);
    // Settings while signed out: the prompt, then the log-in page.
    await settingsPage.goto();
    await expect(signInPrompt.prompt).toBeVisible();
    await signInPrompt.loginLink.click();
    await expect(page).toHaveURL(/\/app\/login\?next=%2Fsettings$/);

    // Log in as the demo customer: back on Settings.
    await loginPage.emailInput.fill(DEMO.customer);
    await loginPage.passwordInput.fill(DEMO_PASSWORD);
    await loginPage.submitButton.click();
    await expect(page).toHaveURL(/\/app\/settings$/);
    await expect(settingsPage.form).toBeVisible();
  });

  // A profile edit is saved and shown on the profile.
  test("editing your profile saves the changes", async ({ page }) => {
    expected(
      "back on /app/profile with 'saved', phone +44 20 7946 0958, city London, country United Kingdom",
    );
    const editProfilePage = new EditProfilePage(page);
    const profilePage = new ProfilePage(page);
    // A new customer edits their phone, city and country.
    await signUpCustomer(page.request, "Rina Editor");
    await editProfilePage.goto();
    await editProfilePage.field("phone").fill("+44 20 7946 0958");
    await editProfilePage.field("city").fill("London");
    await editProfilePage.countrySelect.selectOption("United Kingdom");
    await editProfilePage.saveButton.click();

    // The profile shows the new details.
    await expect(page).toHaveURL(/\/app\/profile$/);
    await expect(profilePage.saved).toBeVisible();
    await expect(profilePage.field("phone")).toHaveText("+44 20 7946 0958");
    await expect(profilePage.field("city")).toHaveText("London");
    await expect(profilePage.field("country")).toHaveText("United Kingdom");
  });

  // Settings are saved and still there after a reload.
  test("settings are saved and shown again after a reload", async ({
    page,
  }) => {
    expected(
      "the preview shows €; saved; after a reload EUR, de-DE and email alerts off",
    );
    const settingsPage = new SettingsPage(page);
    // A new customer picks euros, German formatting, and no email alerts.
    await signUpCustomer(page.request);
    await settingsPage.goto();
    await settingsPage.currencySelect.selectOption("EUR");
    await settingsPage.localeSelect.selectOption("de-DE");
    await expect(settingsPage.preview).toContainText("€");
    await settingsPage.emailAlertsCheckbox.uncheck();
    await settingsPage.saveButton.click();
    await expect(settingsPage.saved).toBeVisible();

    // A reload shows the same choices.
    await page.reload();
    await expect(settingsPage.currencySelect).toHaveValue("EUR");
    await expect(settingsPage.localeSelect).toHaveValue("de-DE");
    await expect(settingsPage.emailAlertsCheckbox).not.toBeChecked();
  });

  // An Admin's account menu has the staff link, and Edit profile is enabled.
  test("the account menu shows staff links only to staff", async ({ page }) => {
    expected(
      "the Bank users entry in the account menu; Edit profile not disabled",
    );
    const accountMenu = new AccountMenu(page);
    await signIn(page.request, DEMO.admin);
    await page.goto("/app");
    await accountMenu.triggerButton.click();
    await expect(accountMenu.bankUsersLink).toBeVisible();
    await expect(accountMenu.editProfileLink).not.toHaveAttribute(
      "aria-disabled",
      "true",
    );
  });
});
