// The Audit log screen, for Admins (/app/admin/audit).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class AuditLogPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // More of it.
  readonly csvLink: Locator;

  // Signed out, or not an Admin.
  readonly forbidden: Locator;

  // The filters.
  readonly filtersForm: Locator;
  readonly actionSelect: Locator;
  readonly doorSelect: Locator;
  readonly actorInput: Locator;
  readonly applyButton: Locator;

  // Loading, an error, or none.
  readonly empty: Locator;

  // The lines, newest first, then "Show more".
  readonly total: Locator;
  readonly table: Locator;
  readonly row: Locator;
  readonly rowAction: Locator;
  readonly rowTarget: Locator;
  readonly rowDoor: Locator;
  readonly moreButton: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("audit-log-page");
    this.csvLink = page.getByTestId("audit-csv");
    this.forbidden = page.getByTestId("audit-forbidden");
    this.filtersForm = page.getByTestId("audit-filters");
    this.actionSelect = page.getByTestId("audit-action");
    this.doorSelect = page.getByTestId("audit-door");
    this.actorInput = page.getByTestId("audit-actor");
    this.applyButton = page.getByTestId("audit-apply");
    this.empty = page.getByTestId("audit-empty");
    this.total = page.getByTestId("audit-total");
    this.table = page.getByTestId("audit-table");
    this.row = page.getByTestId("audit-row");
    this.rowAction = page.getByTestId("audit-row-action");
    this.rowTarget = page.getByTestId("audit-row-target");
    this.rowDoor = page.getByTestId("audit-row-door");
    this.moreButton = page.getByTestId("audit-more");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/admin/audit${query}`);
  }

  // The lines about one target, such as a user's id.
  rowsAbout(target: string): Locator {
    return this.row.filter({ has: this.rowTarget.getByText(target) });
  }

  // The action on one line.
  actionIn(row: Locator): Locator {
    return row.getByTestId("audit-row-action");
  }
}
