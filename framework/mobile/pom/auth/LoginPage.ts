// The app's sign-in screen, for the phone tests. Each part is found by the
// testID the app gives it (mobile/src/screens/LoginScreen.tsx), which Android
// shows to Appium as the element's resource-id.

export class LoginPage {
  // The whole screen, and its parts.
  get page() {
    return $("id=login-page");
  }
  get email() {
    return $("id=login-email");
  }
  get password() {
    return $("id=login-password");
  }
  get submit() {
    return $("id=login-submit");
  }
  get error() {
    return $("id=login-error");
  }
  get runKey() {
    return $("id=app-run-key");
  }
  get signUpLink() {
    return $("id=login-signup-link");
  }

  // Types the email and the password, then presses Sign in with the keyboard
  // still open, the way a person does: the screen must keep the button above
  // the keyboard (found by hand on 2026-12-13, when it didn't).
  async signIn(email: string, password: string): Promise<void> {
    await this.email.setValue(email);
    await this.password.setValue(password);
    await this.submit.click();
  }

  // Why the bank can't be reached, when it can't.
  get problem() {
    return $("id=app-problem");
  }
}
