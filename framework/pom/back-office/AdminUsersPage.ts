// The Bank users screen, for staff (/app/admin/users).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class AdminUsersPage {
  readonly page: Page;

  // More of it.
  readonly bankUserDialog: Locator;

  // Member since, phone, city and country.
  readonly bankUserSince: Locator;
  readonly bankUserCity: Locator;

  // Their accounts and balances.
  readonly bankUserNoAccounts: Locator;
  readonly bankUserAccounts: Locator;

  // Their cards.
  readonly bankUserNoCards: Locator;
  readonly bankUserCards: Locator;

  // A failed freeze.
  readonly bankUserCloseButton: Locator;
  readonly roleDialog: Locator;

  // What went wrong.
  readonly roleError: Locator;

  // Save (only when the role changed) and Cancel.
  readonly roleSaveButton: Locator;
  readonly roleCancelButton: Locator;

  // The screen.
  readonly root: Locator;

  // A customer.
  readonly forbidden: Locator;

  // Support can only look.
  readonly readonlyNote: Locator;

  // The search box.
  readonly searchInput: Locator;

  // A failed lock or unlock, loading, or an error.
  readonly error: Locator;
  readonly loading: Locator;

  // The table.
  readonly usersTable: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allRows: Locator;
  readonly allToggleMenuItems: Locator;
  readonly allBankUserAccounts: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.bankUserDialog = page.getByTestId("bank-user-dialog");
    this.bankUserSince = page.getByTestId("bank-user-since");
    this.bankUserCity = page.getByTestId("bank-user-city");
    this.bankUserNoAccounts = page.getByTestId("bank-user-no-accounts");
    this.bankUserAccounts = page.getByTestId("bank-user-accounts");
    this.bankUserNoCards = page.getByTestId("bank-user-no-cards");
    this.bankUserCards = page.getByTestId("bank-user-cards");
    this.bankUserCloseButton = page.getByTestId("bank-user-close");
    this.roleDialog = page.getByTestId("role-dialog");
    this.roleError = page.getByTestId("role-error");
    this.roleSaveButton = page.getByTestId("role-save");
    this.roleCancelButton = page.getByTestId("role-cancel");
    this.root = page.getByTestId("admin-users-page");
    this.forbidden = page.getByTestId("admin-forbidden");
    this.readonlyNote = page.getByTestId("admin-readonly-note");
    this.searchInput = page.getByTestId("admin-search");
    this.error = page.getByTestId("admin-error");
    this.loading = page.getByTestId("admin-loading");
    this.usersTable = page.getByTestId("admin-users-table");
    this.allRows = page.locator('[data-testid^="admin-row-"]');
    this.allToggleMenuItems = page.locator('[data-testid^="admin-toggle-"]');
    this.allBankUserAccounts = page.locator(
      '[data-testid^="bank-user-account-"]',
    );
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/admin/users${query}`);
  }

  // Their accounts and balances.
  bankUserAccount(id: string): Locator {
    return this.page.getByTestId(`bank-user-account-${id}`);
  }

  // Their cards.
  bankUserCard(cardId: string): Locator {
    return this.page.getByTestId(`bank-user-card-${cardId}`);
  }

  bankUserCardStatus(cardId: string): Locator {
    return this.page.getByTestId(`bank-user-card-status-${cardId}`);
  }

  bankUserCardFreezeButton(cardId: string): Locator {
    return this.page.getByTestId(`bank-user-card-freeze-${cardId}`);
  }

  // The role.
  roleSelect(id: string): Locator {
    return this.page.getByTestId(`admin-role-${id}`);
  }

  // The table.
  row(id: string): Locator {
    return this.page.getByTestId(`admin-row-${id}`);
  }

  roleBadge(id: string): Locator {
    return this.page.getByTestId(`admin-role-badge-${id}`);
  }

  status(id: string): Locator {
    return this.page.getByTestId(`admin-status-${id}`);
  }

  actionsButton(id: string): Locator {
    return this.page.getByTestId(`admin-actions-${id}`);
  }

  menu(id: string): Locator {
    return this.page.getByTestId(`admin-menu-${id}`);
  }

  viewMenuItem(id: string): Locator {
    return this.page.getByTestId(`admin-view-${id}`);
  }

  menuNote(id: string): Locator {
    return this.page.getByTestId(`admin-menu-note-${id}`);
  }

  changeRoleMenuItem(id: string): Locator {
    return this.page.getByTestId(`admin-change-role-${id}`);
  }

  toggleMenuItem(id: string): Locator {
    return this.page.getByTestId(`admin-toggle-${id}`);
  }

  // One user's row, found by their email.
  rowOf(email: string): Locator {
    return this.usersTable.locator("tbody tr", { hasText: email });
  }

  // The cell with a user's email.
  emailCell(email: string): Locator {
    return this.rowOf(email).locator("td", { hasText: email });
  }

  // The menu button on a user's row, found by their email.
  actionsButtonOf(email: string): Locator {
    return this.rowOf(email).getByRole("button", { name: /Actions for/ });
  }
}
