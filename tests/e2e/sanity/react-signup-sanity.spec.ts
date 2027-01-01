// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { PASSWORD, uniqueEmail } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { LoginPage } from "../../../framework/pom/auth/LoginPage";
import { ProfilePage } from "../../../framework/pom/you/ProfilePage";
import { SignUpPage } from "../../../framework/pom/auth/SignUpPage";

// The sanity test of the Sign up screen (/app/signup): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-signup-smoke.spec.ts.

test("the Sign up screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a visitor: Log in opens from it; the terms box ticks and clears; the form creates an account",
  );
  const loginPage = new LoginPage(page);
  const profilePage = new ProfilePage(page);
  const signUpPage = new SignUpPage(page);

  await signUpPage.goto();

  await test.step("the Log in link opens Log in", async () => {
    await signUpPage.loginLink.click();
    await expect(loginPage.form, "the Log in form").toBeVisible();
    await page.goBack();
    await expect(signUpPage.form, "Back returns to Sign up").toBeVisible();
  });

  await test.step("the terms box can be ticked and cleared", async () => {
    await signUpPage.acceptTermsCheckbox.check();
    await expect(signUpPage.acceptTermsCheckbox, "ticked").toBeChecked();
    await signUpPage.acceptTermsCheckbox.uncheck();
    await expect(
      signUpPage.acceptTermsCheckbox,
      "and cleared",
    ).not.toBeChecked();
  });

  await test.step("the form creates an account", async () => {
    await signUpPage.signUp("Sanity Newcomer", uniqueEmail("sanity"), PASSWORD);
    await expect(
      profilePage.welcome,
      "the new customer is welcomed",
    ).toBeVisible();
  });
});
