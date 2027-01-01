// Smoke for the Test Runner app before anybody is signed in: Sign in, Create
// account and Update required each open with every part in its place.
//
// Nothing is pressed but what opens the next screen: what the buttons do is in
// tests/mobile-runner/sanity/auth-sanity.spec.ts.

// The app on a runner of the test's own; looking at a whole screen; the result
// block; the app's version; the screens.
import { seeWhole } from "../../../framework/mobile/look";
import { expected } from "../../../framework/mobile/resultBlock";
import {
  openEmptyRunner,
  openRunner,
} from "../../../framework/mobile/runnerApp";
import { NEWER_ONLY } from "../../../framework/mobile/runner/steps";
import { SignInPage } from "../../../framework/mobile/runner/pom/SignInPage";
import { UpdatePage } from "../../../framework/mobile/runner/pom/UpdatePage";

// The screens, found by their testIDs.
const signIn = new SignInPage();
const update = new UpdatePage();

describe("Smoke: the Test Runner app before signing in", () => {
  it("Sign in and Create account show every part", async () => {
    expected(
      "on a runner for invited people: Sign in has its two halves, the name, the password with its eye, and the button; Create account has the same and the invite code; no problem on either",
    );
    await openRunner({
      TR_SIGNUP_MODE: "invite",
      TR_INVITE_CODE: "an-invite-code-for-one-phone-test",
    });
    await seeWhole("Sign in", signIn, signIn.error, [
      ["the Sign in half", signIn.signInTab],
      ["the Create account half", signIn.createTab],
      ["the name box", signIn.username],
      ["the password box", signIn.password],
      ["the eye", signIn.eye],
      ["the Sign in button", signIn.submit],
    ]);
    await signIn.createTab.click();
    await seeWhole("Create account", signIn, signIn.createError, [
      ["the name box", signIn.newUsername],
      ["the password box", signIn.newPassword],
      ["the eye", signIn.newEye],
      ["the invite code box", signIn.invite],
      ["the Create account button", signIn.create],
    ]);
  });

  it("Update required shows both versions and Check again", async () => {
    expected(
      "on a runner that needs a newer app: this app's version, the one it needs, and Check again",
    );
    await openEmptyRunner(NEWER_ONLY);
    await seeWhole("Update required", update, null, [
      ["this app's version", update.appVersion],
      ["the version it needs", update.requiredVersion],
      ["Check again", update.checkAgain],
    ]);
  });
});
