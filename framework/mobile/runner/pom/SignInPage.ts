// The runner app's first screen, with its two halves, Sign in and Create
// account (mobile-runner/src/screens/AuthScreen.tsx), found by their testIDs.

export class SignInPage {
  // The whole screen, and the switch between the two halves.
  get page() {
    return $("id=auth-screen");
  }
  get signInTab() {
    return $("id=auth-tab-signin");
  }
  get createTab() {
    return $("id=auth-tab-signup");
  }

  // Sign in: its boxes, the eye that shows the password, its button, and what
  // went wrong.
  get username() {
    return $("id=signin-username");
  }
  get password() {
    return $("id=signin-password");
  }
  get eye() {
    return $("id=signin-password-show");
  }
  get submit() {
    return $("id=signin-submit");
  }
  get error() {
    return $("id=signin-error");
  }

  // Create account: the same, the invite code, and the words shown when the
  // runner takes no new accounts.
  get newUsername() {
    return $("id=signup-username");
  }
  get newPassword() {
    return $("id=signup-password");
  }
  get newEye() {
    return $("id=signup-password-show");
  }
  get invite() {
    return $("id=signup-invite");
  }
  get create() {
    return $("id=signup-submit");
  }
  get createError() {
    return $("id=signup-error");
  }
  get closed() {
    return $("id=signup-closed");
  }

  // Types the name and the password, then presses Sign in.
  async signIn(username: string, password: string): Promise<void> {
    await this.username.setValue(username);
    await this.password.setValue(password);
    await this.submit.click();
  }
}
