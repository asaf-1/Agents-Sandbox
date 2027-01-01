// Users (#/users), for an administrator: who can sign in, and how an account is
// made.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class UsersPage {
  readonly page: Page;

  // The screen, its title, how many accounts there are, and Refresh.
  readonly root: Locator;
  readonly heading: Locator;
  readonly count: Locator;
  readonly refreshButton: Locator;
  readonly error: Locator;
  readonly status: Locator;

  // The sign-up policy: the mode, and whether an invite code is set.
  readonly policy: Locator;
  readonly signUpMode: Locator;
  readonly inviteCode: Locator;

  // The accounts.
  readonly table: Locator;
  readonly rows: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("panel-users");
    this.heading = page.getByTestId("users-panel");
    this.count = page.getByTestId("users-count");
    this.refreshButton = page.getByTestId("users-refresh");
    this.error = page.getByTestId("users-error");
    this.status = page.getByTestId("users-status");
    this.policy = page.getByTestId("users-policy");
    this.signUpMode = page.getByTestId("users-signup-mode");
    this.inviteCode = page.getByTestId("users-invite-code");
    this.table = page.getByTestId("users-table");
    this.rows = page.getByTestId("user-row");
  }

  // Opens the screen by its address.
  async goto(): Promise<void> {
    await this.page.goto("/#/users");
  }

  // One person's row, and its parts: role, online, and its buttons. Keep shows
  // only while Delete waits for its second click.
  row(name: string): Locator {
    return this.rows.filter({
      has: this.page.getByTestId("user-name").getByText(name, { exact: true }),
    });
  }
  roleOf(name: string): Locator {
    return this.row(name).getByTestId("user-role-value");
  }
  onlineOf(name: string): Locator {
    return this.row(name).getByTestId("user-online");
  }
  roleButton(name: string): Locator {
    return this.row(name).getByTestId("user-role");
  }
  passwordButton(name: string): Locator {
    return this.row(name).getByTestId("user-password");
  }
  deleteButton(name: string): Locator {
    return this.row(name).getByTestId("user-delete");
  }
  keepButton(name: string): Locator {
    return this.row(name).getByTestId("user-delete-cancel");
  }
}
