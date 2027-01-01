// The Log in screen (/app/login).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class LoginPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // The form.
  readonly form: Locator;

  // The email, with its error.
  readonly emailInput: Locator;
  readonly emailError: Locator;

  // The password, with its error.
  readonly passwordInput: Locator;
  readonly passwordError: Locator;

  // The server's answer, such as a wrong password.
  readonly error: Locator;
  readonly submitButton: Locator;
  readonly signupLink: Locator;

  // The demo accounts and their shared password.
  readonly demoAccounts: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("login-page");
    this.form = page.getByTestId("login-form");
    this.emailInput = page.getByTestId("login-email");
    this.emailError = page.getByTestId("login-email-error");
    this.passwordInput = page.getByTestId("login-password");
    this.passwordError = page.getByTestId("login-password-error");
    this.error = page.getByTestId("login-error");
    this.submitButton = page.getByTestId("login-submit");
    this.signupLink = page.getByTestId("login-signup-link");
    this.demoAccounts = page.getByTestId("login-demo-accounts");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/login${query}`);
  }

  // Fills in the form and presses Log in.
  async logIn(email: string, password: string): Promise<void> {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(password);
    await this.submitButton.click();
  }
}
