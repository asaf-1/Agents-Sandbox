// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { DEMO, DEMO_PASSWORD } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { LoginPage } from "../../../framework/pom/auth/LoginPage";
import { ProfilePage } from "../../../framework/pom/you/ProfilePage";
import { SignUpPage } from "../../../framework/pom/auth/SignUpPage";

// The sanity test of the Log in screen (/app/login): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-login-smoke.spec.ts.

test("the Log in screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a visitor: Sign up opens from it; the demo customer signs in and lands on the profile",
  );
  const loginPage = new LoginPage(page);
  const profilePage = new ProfilePage(page);
  const signUpPage = new SignUpPage(page);

  await loginPage.goto();

  await test.step("the Sign up link opens Sign up", async () => {
    await loginPage.signupLink.click();
    await expect(signUpPage.form, "the Sign up form").toBeVisible();
    await page.goBack();
    await expect(loginPage.form, "Back returns to Log in").toBeVisible();
  });

  await test.step("the boxes take text, and Log in signs in", async () => {
    await loginPage.logIn(DEMO.customer, DEMO_PASSWORD);
    await expect(
      profilePage.email,
      "the profile shows who signed in",
    ).toHaveText(DEMO.customer);
  });
});
