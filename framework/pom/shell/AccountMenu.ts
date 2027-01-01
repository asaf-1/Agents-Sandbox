// The account menu on the top bar.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class AccountMenu {
  readonly page: Page;

  // The chip.
  readonly triggerButton: Locator;

  // The menu, opened under the chip.
  readonly accountMenu: Locator;

  // A guest.
  readonly loginLink: Locator;
  readonly signupLink: Locator;

  // View profile, for everyone.
  readonly viewProfileLink: Locator;

  // Edit profile and Settings.
  readonly editProfileLink: Locator;
  readonly settingsLink: Locator;

  // Staff only.
  readonly bankUsersLink: Locator;

  // Signed in.
  readonly logoutMenuItem: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.triggerButton = page.getByTestId("account-menu-trigger");
    this.accountMenu = page.getByTestId("account-menu");
    this.loginLink = page.getByTestId("account-menu-login");
    this.signupLink = page.getByTestId("account-menu-signup");
    this.viewProfileLink = page.getByTestId("account-menu-view-profile");
    this.editProfileLink = page.getByTestId("account-menu-edit-profile");
    this.settingsLink = page.getByTestId("account-menu-settings");
    this.bankUsersLink = page.getByTestId("account-menu-bank-users");
    this.logoutMenuItem = page.getByTestId("account-menu-logout");
  }
}
