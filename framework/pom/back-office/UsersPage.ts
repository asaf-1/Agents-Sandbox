// The back office's Users page (/app/users): the search, New user and its
// dialog, and the table with a ⋯ menu (View, Edit, and Delete for an Admin) on
// each row.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";
// The page's actions (with their intent words) and its contract.
import { usersPageProfile } from "../../agents/recovery/pageProfiles/usersPageProfile";
import { usersPageContract } from "../../agents/validation/contracts";
// The base page that heals a stale locator.
import { SelfHealingPage } from "../SelfHealingPage";

export class UsersPage extends SelfHealingPage {
  // The parts of the page the tests read directly.
  readonly heading: Locator;
  readonly table: Locator;
  readonly rows: Locator;
  readonly search: Locator;
  readonly createDialog: Locator;
  readonly editDialog: Locator;
  readonly deleteError: Locator;

  // The rest of the screen's parts.
  // Delete.
  readonly detailsDialog: Locator;
  readonly detailsId: Locator;
  readonly detailsName: Locator;
  readonly detailsRole: Locator;
  readonly detailsStatus: Locator;
  readonly detailsCloseButton: Locator;
  readonly editForm: Locator;

  // The role.
  readonly editRoleSelect: Locator;

  // The status.
  readonly editStatusSelect: Locator;

  // What went wrong.
  readonly editError: Locator;
  readonly editSaveButton: Locator;
  readonly editCancelButton: Locator;

  // The screen.
  readonly root: Locator;

  // What went wrong.
  readonly asof: Locator;

  // Loading.
  readonly loading: Locator;

  // The error.
  readonly error: Locator;

  // No match, or the table with a menu on each row.
  readonly noResults: Locator;
  readonly createOpenButton: Locator;

  // The dark backdrop and the dialog, on top of the page.
  readonly createOverlay: Locator;

  // The form.
  readonly createForm: Locator;

  // The name, with its label unless the bug is armed, and its error.
  readonly createNameInput: Locator;
  readonly createNameError: Locator;

  // The role.
  readonly createRoleSelect: Locator;

  // The server's error, such as a 409.
  readonly createServerError: Locator;

  // Create (locked while saving) and Cancel.
  readonly createSubmitButton: Locator;
  readonly createCancelButton: Locator;

  // Finds each part by its role or data-testid.
  constructor(page: Page) {
    super(page, usersPageProfile.pageLabel);
    this.heading = page.getByRole("heading", { name: "Users" });
    this.table = page.getByTestId("users-table");
    this.rows = page.locator("[data-testid^='user-row-']");
    this.search = page.getByTestId("users-search");
    this.createDialog = page.getByTestId("users-create-dialog");
    this.editDialog = page.getByTestId("user-edit-dialog");
    this.deleteError = page.getByTestId("users-delete-error");
    this.detailsDialog = page.getByTestId("user-details-dialog");
    this.detailsId = page.getByTestId("user-details-id");
    this.detailsName = page.getByTestId("user-details-name");
    this.detailsRole = page.getByTestId("user-details-role");
    this.detailsStatus = page.getByTestId("user-details-status");
    this.detailsCloseButton = page.getByTestId("user-details-close");
    this.editForm = page.getByTestId("user-edit-form");
    this.editRoleSelect = page.getByTestId("user-edit-role");
    this.editStatusSelect = page.getByTestId("user-edit-status");
    this.editError = page.getByTestId("user-edit-error");
    this.editSaveButton = page.getByTestId("user-edit-save");
    this.editCancelButton = page.getByTestId("user-edit-cancel");
    this.root = page.getByTestId("users-page");
    this.asof = page.getByTestId("users-asof");
    this.loading = page.getByTestId("users-loading");
    this.error = page.getByTestId("users-error");
    this.noResults = page.getByTestId("users-no-results");
    this.createOpenButton = page.getByTestId("users-create-open");
    this.createOverlay = page.getByTestId("users-create-overlay");
    this.createForm = page.getByTestId("users-create-form");
    this.createNameInput = page.getByTestId("users-create-name");
    this.createNameError = page.getByTestId("users-create-name-error");
    this.createRoleSelect = page.getByTestId("users-create-role");
    this.createServerError = page.getByTestId("users-create-server-error");
    this.createSubmitButton = page.getByTestId("users-create-submit");
    this.createCancelButton = page.getByTestId("users-create-cancel");
  }

  // Opens the page, under a test's own runKey when one is given.
  async goto(runKey?: string) {
    await this.page.goto(
      runKey ? `/app/users?runKey=${encodeURIComponent(runKey)}` : "/app/users",
    );
    await this.heading.waitFor({ state: "visible" });
  }

  // Waits until the table shows its users.
  async waitForUsersLoaded(timeoutMs = 5000) {
    await this.rows.first().waitFor({ state: "visible", timeout: timeoutMs });
  }

  // One user's row, and the ⋯ button on it, by the user's id.
  row(id: string): Locator {
    return this.page.getByTestId(`user-row-${id}`);
  }

  actionsButton(id: string): Locator {
    return this.page.getByTestId(`user-actions-${id}`);
  }

  // Fails the test unless the page matches its contract.
  async expectLoaded() {
    return this.validateContractOrThrow(usersPageContract);
  }

  // Each action below goes through the healing click or fill of the base page.
  async openCreate() {
    return this.clickAction(usersPageProfile.actions.openCreate);
  }

  async fillCreateName(name: string) {
    return this.fillAction(usersPageProfile.actions.createName, name);
  }

  async submitCreate() {
    return this.clickAction(usersPageProfile.actions.submitCreate);
  }

  async searchFor(text: string) {
    return this.fillAction(usersPageProfile.actions.search, text);
  }

  // One part, by its id.
  menu(userId: string): Locator {
    return this.page.getByTestId(`user-menu-${userId}`);
  }

  // One part, by its id.
  viewMenuItem(userId: string): Locator {
    return this.page.getByTestId(`user-view-${userId}`);
  }

  // One part, by its id.
  editMenuItem(userId: string): Locator {
    return this.page.getByTestId(`user-edit-${userId}`);
  }

  // Delete.
  deleteMenuItem(userId: string): Locator {
    return this.page.getByTestId(`user-delete-${userId}`);
  }

  // No match, or the table with a menu on each row.
  name(userId: string): Locator {
    return this.page.getByTestId(`user-name-${userId}`);
  }
}
