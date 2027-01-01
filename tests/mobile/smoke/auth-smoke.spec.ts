// Smoke for the screens before signing in, in the bank's phone app: Sign in, Create
// an account and Update required each open with every part in its place.
//
// Nothing is pressed but what opens the next screen: what the buttons do is in
// tests/mobile/sanity/auth-sanity.spec.ts.

// The run key; opening the app; looking at a whole screen; the result block; a
// bank that needs a newer app; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import { scrollTo } from "../../../framework/mobile/android";
import { openWithRunKey } from "../../../framework/mobile/app";
import { seeWhole } from "../../../framework/mobile/look";
import { expected } from "../../../framework/mobile/resultBlock";
import { onBankThatNeedsNewerApp } from "../../../framework/mobile/steps";
import { LoginPage } from "../../../framework/mobile/pom/auth/LoginPage";
import { SignUpPage } from "../../../framework/mobile/pom/auth/SignUpPage";
import { UpdatePage } from "../../../framework/mobile/pom/auth/UpdatePage";

// The screens, found by their testIDs.
const login = new LoginPage();
const signUp = new SignUpPage();
const update = new UpdatePage();

describe("Smoke: before signing in, in the phone app", () => {
  // Signed out: the two screens a new person meets.
  it("Sign in and Create an account show every part", async () => {
    expected(
      "Sign in: the boxes, both buttons and the run key; Create an account: the three boxes, the terms and the button; no problem on either",
    );
    await openWithRunKey(uniqueRunKey("mobile-smoke-auth"));
    await seeWhole("Sign in", login, login.problem, [
      ["the email box", login.email],
      ["the password box", login.password],
      ["Sign in", login.submit],
      ["Create an account", login.signUpLink],
      ["the test's run key", login.runKey],
    ]);
    await (await scrollTo(login.signUpLink, "up")).click();
    await seeWhole("Create an account", signUp, signUp.error, [
      ["the name box", signUp.name],
      ["the email box", signUp.email],
      ["the password box", signUp.password],
      ["the terms switch", signUp.accept],
      ["Create account", signUp.submit],
    ]);
  });

  // An app too old for its bank.
  it("Update required shows every part", async () => {
    expected(
      "on a bank that needs a newer app: both versions and Check again, with nothing behind them",
    );
    await onBankThatNeedsNewerApp(() =>
      seeWhole("Update required", update, login.page, [
        ["this app's version", update.appVersion],
        ["the version the bank needs", update.requiredVersion],
        ["Check again", update.checkAgain],
      ]),
    );
  });
});
