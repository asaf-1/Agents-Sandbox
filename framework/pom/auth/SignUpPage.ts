// The Sign up screen (/app/signup).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class SignUpPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // The limit, in the server's numbers.
  readonly limit: Locator;
  readonly form: Locator;

  // The terms box, with its error.
  readonly acceptTermsCheckbox: Locator;
  readonly acceptTermsError: Locator;

  // Any other error from the server.
  readonly signupError: Locator;

  // Create account.
  readonly submitButton: Locator;

  // A link to log in instead.
  readonly loginLink: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("signup-page");
    this.limit = page.getByTestId("signup-limit");
    this.form = page.getByTestId("signup-form");
    this.acceptTermsCheckbox = page.getByTestId("signup-acceptTerms");
    this.acceptTermsError = page.getByTestId("signup-acceptTerms-error");
    this.signupError = page.getByTestId("signup-error");
    this.submitButton = page.getByTestId("signup-submit");
    this.loginLink = page.getByTestId("signup-login-link");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/signup${query}`);
  }

  // Fills in the whole form, accepts the terms and presses Create account.
  async signUp(
    fullName: string,
    email: string,
    password: string,
  ): Promise<void> {
    await this.field("fullName").fill(fullName);
    await this.field("email").fill(email);
    await this.field("password").fill(password);
    await this.field("confirmPassword").fill(password);
    await this.acceptTermsCheckbox.check();
    await this.submitButton.click();
  }

  // The four text fields, each with its error.
  field(name: string): Locator {
    return this.page.getByTestId(`signup-${name}`);
  }

  error(name: string): Locator {
    return this.page.getByTestId(`signup-${name}-error`);
  }
}
