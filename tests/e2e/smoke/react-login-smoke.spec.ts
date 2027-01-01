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
import { LoginPage } from "../../../framework/pom/auth/LoginPage";

// The smoke test of the Log in screen (/app/login): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-login-sanity.spec.ts.

test("the Log in screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a visitor: the heading 'Log in', the menu, and 6 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const loginPage = new LoginPage(page);

  // From here on, every error the browser sees is a problem;
  // a visitor's "who am I" answers 401, and that is right.
  const watched = watchBrowser(page, baseURL!, [
    { method: "GET", path: "/api/bank/me", status: 401 },
  ]);

  await test.step("open the screen: its heading and the menu", async () => {
    await loginPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText("Log in");
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(loginPage.form, "the form").toBeVisible();
    await expect(loginPage.emailInput, "the email box").toBeVisible();
    await expect(loginPage.passwordInput, "the password box").toBeVisible();
    await expect(loginPage.submitButton, "Log in").toBeVisible();
    await expect(loginPage.signupLink, "the link to Sign up").toBeVisible();
    await expect(loginPage.demoAccounts, "the demo accounts").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
