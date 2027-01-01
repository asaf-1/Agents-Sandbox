// The bell on the top bar and the list it opens.
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class NotificationBell {
  readonly page: Page;

  // The bell, with the unread count (99+ above 99).
  readonly bellButton: Locator;
  readonly count: Locator;
  readonly menu: Locator;

  // The title, and Mark all read.
  readonly markAllButton: Locator;

  // Nothing to show yet.
  readonly empty: Locator;

  // A link to every notification.
  readonly seeAllMenuItem: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allItemMenuItems: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.bellButton = page.getByTestId("notif-bell");
    this.count = page.getByTestId("notif-count");
    this.menu = page.getByTestId("notif-menu");
    this.markAllButton = page.getByTestId("notif-mark-all");
    this.empty = page.getByTestId("notif-empty");
    this.seeAllMenuItem = page.getByTestId("notif-see-all");
    this.allItemMenuItems = page.locator('[data-testid^="notif-item-"]');
  }

  // Each one.
  itemMenuItem(noteId: string): Locator {
    return this.page.getByTestId(`notif-item-${noteId}`);
  }
}
