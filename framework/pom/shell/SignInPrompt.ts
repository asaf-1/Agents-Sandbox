// The card that asks a signed-out visitor to log in, on any screen.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class SignInPrompt {
  readonly page: Page;

  // More of it.
  readonly prompt: Locator;

  // Log in comes back to this page afterwards.
  readonly loginLink: Locator;
  readonly signupLink: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.prompt = page.getByTestId("signin-prompt");
    this.loginLink = page.getByTestId("signin-prompt-login");
    this.signupLink = page.getByTestId("signin-prompt-signup");
  }
}
