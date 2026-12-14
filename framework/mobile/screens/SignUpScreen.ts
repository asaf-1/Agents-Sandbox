// The app's Create an account screen, for the phone tests
// (mobile/src/screens/SignUpScreen.tsx).

export class SignUpScreen {
  // The whole screen, its boxes, the terms switch, the button and the bank's
  // reason when it says no.
  get page() {
    return $("id=signup-page");
  }
  get name() {
    return $("id=signup-name");
  }
  get email() {
    return $("id=signup-email");
  }
  get password() {
    return $("id=signup-password");
  }
  get accept() {
    return $("id=signup-accept");
  }
  get submit() {
    return $("id=signup-submit");
  }
  get error() {
    return $("id=signup-error");
  }

  // Fills the form the way a person does, accepts the terms, and creates the
  // account.
  async signUp(fullName: string, email: string, password: string) {
    await this.name.setValue(fullName);
    await this.email.setValue(email);
    await this.password.setValue(password);
    await this.accept.click();
    await this.submit.click();
  }
}
