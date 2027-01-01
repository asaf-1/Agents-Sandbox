// The Devices screen (/app/devices).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class DevicesPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // The device count, the list, and Log out everywhere else.
  readonly count: Locator;

  // A failed list.
  readonly error: Locator;

  // Each device.
  readonly list: Locator;
  readonly deviceRow: Locator;
  readonly deviceName: Locator;
  readonly deviceCurrent: Locator;
  readonly deviceEndButton: Locator;

  // How many were signed out, or what went wrong.
  readonly ended: Locator;
  readonly actionError: Locator;

  // Log out everywhere else, while there are other devices.
  readonly endOthersButton: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("devices-page");
    this.count = page.getByTestId("devices-count");
    this.error = page.getByTestId("devices-error");
    this.list = page.getByTestId("devices-list");
    this.deviceRow = page.getByTestId("device-row");
    this.deviceName = page.getByTestId("device-name");
    this.deviceCurrent = page.getByTestId("device-current");
    this.deviceEndButton = page.getByTestId("device-end");
    this.ended = page.getByTestId("devices-ended");
    this.actionError = page.getByTestId("devices-action-error");
    this.endOthersButton = page.getByTestId("devices-end-others");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/devices${query}`);
  }
}
