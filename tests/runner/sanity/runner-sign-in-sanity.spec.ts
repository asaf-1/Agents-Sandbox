// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test as base,
} from "../../../framework/fixtures/resultBlock";
// A signed-out start.
import { SIGNED_OUT } from "../../../framework/helpers/runner";
// A runner of the test's own, and what is on it.
import {
  INVITE,
  OWNER,
  PASSWORD,
  ownRunner,
  type OwnRunner,
} from "../../../framework/runner/ownRunner";
// The steps these tests share with others.
import {
  createAccount,
  expectSignedIn,
  signInAs,
} from "../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../framework/runner/pom/shell/RunnerShell";
import { SignInPage } from "../../../framework/runner/pom/SignInPage";

// The sanity test of the runner's Sign in screen (the address, signed out): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is runner-sign-in-smoke.spec.ts.

// A runner of the test's own, so nothing pressed here is seen by another test.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT });

test("the Sign in screen's tabs, theme switch and both buttons work", async ({
  page,
}) => {
  expected(
    "signed out: each tab shows its own form; the theme goes system, light, dark and back; Sign in lets the owner in; Create account makes one and lets her in",
  );
  const shell = new RunnerShell(page);
  const signInPage = new SignInPage(page);

  await signInPage.goto();

  await test.step("each tab shows its own form", async () => {
    await signInPage.signUpTab.click();
    await expect(signInPage.signUpForm, "Create account opens").toBeVisible();
    await expect(signInPage.signInForm, "Sign in closes").toBeHidden();
    await expect(signInPage.inviteCode, "it asks for the code").toBeVisible();
    await signInPage.signInTab.click();
    await expect(signInPage.signInForm, "Sign in is back").toBeVisible();
    await expect(signInPage.signUpForm, "the other closes").toBeHidden();
  });

  await test.step("the theme switch goes round", async () => {
    await expect(signInPage.themeLabel, "the system's own").toHaveText(
      "system",
    );
    for (const theme of ["light", "dark"]) {
      await signInPage.themeButton.click();
      await expect(signInPage.themeLabel, "the button says it").toHaveText(
        theme,
      );
      await expect(shell.html, `the page is ${theme}`).toHaveAttribute(
        "data-theme",
        theme,
      );
    }
    await signInPage.themeButton.click();
    await expect(signInPage.themeLabel, "and round again").toHaveText("system");
  });

  await test.step("Sign in opens the runner", async () => {
    await signInAs(page, OWNER, PASSWORD);
    await expectSignedIn(page, OWNER, "the owner is in");
  });

  await test.step("Create account makes one", async () => {
    await shell.signOutButton.click();
    await expect(signInPage.root, "signed out").toBeVisible();
    await createAccount(page, {
      username: "dana",
      password: PASSWORD,
      invite: INVITE,
    });
    await expectSignedIn(page, "dana", "the new person is in");
  });
});
