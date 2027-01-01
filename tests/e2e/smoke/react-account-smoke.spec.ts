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
import { AccountPage } from "../../../framework/pom/you/AccountPage";
import { AppShell } from "../../../framework/pom/shell/AppShell";

// The smoke test of the Sign-in status screen (/app/account): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-account-sanity.spec.ts.

test("the Sign-in status screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a visitor: the heading 'Sign-in status', the menu, and 8 parts of the screen visible; no error in the page, the console or the network",
  );
  const accountPage = new AccountPage(page);
  const appShell = new AppShell(page);

  // From here on, every error the browser sees is a problem;
  // a visitor's "who am I" answers 401, and that is right.
  const watched = watchBrowser(page, baseURL!, [
    { method: "GET", path: "/api/bank/me", status: 401 },
  ]);

  await test.step("open the screen: its heading and the menu", async () => {
    await accountPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Sign-in status",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(
      accountPage.accountBank,
      "the bank account card",
    ).toBeVisible();
    await expect(accountPage.backOffice, "the back office card").toBeVisible();
    await expect(accountPage.guest, "nobody is signed in").toBeVisible();
    await expect(accountPage.signInForm, "the form").toBeVisible();
    await expect(accountPage.emailInput, "the email").toBeVisible();
    await expect(accountPage.passwordInput, "the password").toBeVisible();
    await expect(accountPage.submitButton, "Sign in").toBeVisible();
    await expect(accountPage.demoAccounts, "the demo staff").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
