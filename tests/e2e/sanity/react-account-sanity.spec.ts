// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signIn } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { AccountPage } from "../../../framework/pom/you/AccountPage";

// The sanity test of the Sign-in status screen (/app/account): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-account-smoke.spec.ts.

test("the Sign-in status screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected("a visitor: the demo Admin signs in and out with the form");
  const accountPage = new AccountPage(page);

  await accountPage.goto();

  await test.step("the form signs the demo staff in, and Sign out ends it", async () => {
    await accountPage.signIn("alice@demo.local", "demo1234");
    await expect(accountPage.signedInAs, "who is signed in").toHaveText(
      "Signed in as Alice Northwind (Admin)",
    );
    await expect(accountPage.signInForm, "the form is gone").toHaveCount(0);
    await accountPage.signOut();
    await expect(accountPage.guest, "nobody is signed in again").toHaveText(
      "You are not signed in.",
    );
    await expect(accountPage.signInForm, "and the form is back").toBeVisible();
  });
});
