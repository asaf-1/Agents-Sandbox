// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { SignUpPage } from "../../../framework/pom/auth/SignUpPage";

// The smoke test of the Sign up screen (/app/signup): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-signup-sanity.spec.ts.

test("the Sign up screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a visitor: the heading 'Create your account', the menu, and 8 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const signUpPage = new SignUpPage(page);

  // From here on, every error the browser sees is a problem;
  // a visitor's "who am I" answers 401, and that is right.
  const watched = watchBrowser(page, baseURL!, [
    { method: "GET", path: "/api/bank/me", status: 401 },
  ]);

  await test.step("open the screen: its heading and the menu", async () => {
    await signUpPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Create your account",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(signUpPage.form, "the form").toBeVisible();
    await expect(signUpPage.field("fullName"), "the name box").toBeVisible();
    await expect(signUpPage.field("email"), "the email box").toBeVisible();
    await expect(
      signUpPage.field("password"),
      "the password box",
    ).toBeVisible();
    await expect(
      signUpPage.field("confirmPassword"),
      "the second password box",
    ).toBeVisible();
    await expect(signUpPage.acceptTermsCheckbox, "the terms").toBeVisible();
    await expect(signUpPage.submitButton, "Create account").toBeVisible();
    await expect(signUpPage.loginLink, "the link to Log in").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
