// The Notifications screen (/app/notifications).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class NotificationsPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // More of it.
  readonly unread: Locator;
  readonly markAllButton: Locator;

  // Nothing yet.
  readonly empty: Locator;

  // Each one.
  readonly list: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allNotificationButtons: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("notifications-page");
    this.unread = page.getByTestId("notifications-unread");
    this.markAllButton = page.getByTestId("notifications-mark-all");
    this.empty = page.getByTestId("notifications-empty");
    this.list = page.getByTestId("notifications-list");
    this.allNotificationButtons = page.locator(
      '[data-testid^="notification-"]',
    );
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/notifications${query}`);
  }

  // Each one.
  notificationButton(noteId: string): Locator {
    return this.page.getByTestId(`notification-${noteId}`);
  }

  // The notifications that say this.
  notificationsAbout(text: string | RegExp): Locator {
    return this.allNotificationButtons.filter({ hasText: text });
  }
}
