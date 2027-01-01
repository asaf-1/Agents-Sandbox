// The sign-in card: Sign in, and Create account.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class SignInPage {
  readonly page: Page;

  // The screen, its title, and the theme switch.
  readonly root: Locator;
  readonly heading: Locator;
  readonly themeButton: Locator;
  readonly themeLabel: Locator;

  // The two tabs, and the form each one shows.
  readonly signInTab: Locator;
  readonly signUpTab: Locator;
  readonly signInForm: Locator;
  readonly signUpForm: Locator;

  // Sign in.
  readonly username: Locator;
  readonly password: Locator;
  readonly submit: Locator;
  readonly error: Locator;

  // Create account.
  readonly newUsername: Locator;
  readonly newPassword: Locator;
  readonly inviteCode: Locator;
  readonly usernameHint: Locator;
  readonly passwordHint: Locator;
  readonly createButton: Locator;
  readonly createError: Locator;

  // The line under the forms.
  readonly note: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("auth-screen");
    this.heading = page.getByRole("heading", { level: 1 });
    this.themeButton = page.getByTestId("theme-toggle-auth");
    this.themeLabel = page.getByTestId("theme-label-auth");
    this.signInTab = page.getByTestId("auth-tab-signin");
    this.signUpTab = page.getByTestId("auth-tab-signup");
    this.signInForm = page.getByTestId("signin-form");
    this.signUpForm = page.getByTestId("signup-form");
    this.username = page.getByTestId("signin-username");
    this.password = page.getByTestId("signin-password");
    this.submit = page.getByTestId("signin-submit");
    this.error = page.getByTestId("signin-error");
    this.newUsername = page.getByTestId("signup-username");
    this.newPassword = page.getByTestId("signup-password");
    this.inviteCode = page.getByTestId("signup-invite");
    this.usernameHint = page.getByTestId("signup-username-hint");
    this.passwordHint = page.getByTestId("signup-password-hint");
    this.createButton = page.getByTestId("signup-submit");
    this.createError = page.getByTestId("signup-error");
    this.note = page.getByTestId("auth-note");
  }

  // Opens the runner, at an address such as "#/history" when one is given.
  async goto(address = ""): Promise<void> {
    await this.page.goto(`/${address}`);
  }

  // Fills Sign in and sends it.
  async signIn(username: string, password: string): Promise<void> {
    await this.username.fill(username);
    await this.password.fill(password);
    await this.submit.click();
  }

  // Opens Create account and fills it, without sending it.
  async fillAccount(form: {
    username: string;
    password: string;
    invite: string;
  }): Promise<void> {
    await this.signUpTab.click();
    await this.newUsername.fill(form.username);
    await this.newPassword.fill(form.password);
    await this.inviteCode.fill(form.invite);
  }
}
