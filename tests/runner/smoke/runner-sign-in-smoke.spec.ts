// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// A signed-out start.
import { SIGNED_OUT } from "../../../framework/helpers/runner";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { SignInPage } from "../../../framework/runner/pom/SignInPage";

// The smoke test of the runner's Sign in screen (the address, signed out): it renders, every part
// is in its place, and nothing goes wrong on the way. Nothing is pressed here; that
// is runner-sign-in-sanity.spec.ts.

// Nobody is signed in.
test.use({ storageState: SIGNED_OUT });

test("the Sign in screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "signed out: the title, Sign in and Create account, the form with its name, password and button, and the theme switch; no error in the page, the console or the network",
  );

  const signInPage = new SignInPage(page);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading", async () => {
    await signInPage.goto();
    await expect(signInPage.heading, "the heading names it").toHaveText(
      "Run the tests, without GitHub",
    );
  });

  await test.step("every part is in its place", async () => {
    await expect(signInPage.signInTab, "Sign in").toBeVisible();
    await expect(signInPage.signUpTab, "Create account").toBeVisible();
    await expect(signInPage.username, "the name").toBeVisible();
    await expect(signInPage.password, "the password").toBeVisible();
    await expect(signInPage.submit, "the Sign in button").toBeEnabled();
    await expect(signInPage.themeButton, "the theme switch").toBeVisible();
    await expect(
      signInPage.signUpForm,
      "the other form waits for its tab",
    ).toBeHidden();
    await expect(signInPage.error, "no problem shown").toBeEmpty();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
