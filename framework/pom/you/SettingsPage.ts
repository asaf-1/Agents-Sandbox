// The Settings screen (/app/settings).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class SettingsPage {
  readonly page: Page;

  // More of it.
  readonly preview: Locator;

  // The screen.
  readonly root: Locator;

  // The form.
  readonly form: Locator;

  // Display.
  readonly currencySelect: Locator;
  readonly localeSelect: Locator;

  // Emails.
  readonly emailAlertsCheckbox: Locator;
  readonly statementEmailsCheckbox: Locator;

  // Saved, or what went wrong.
  readonly saved: Locator;
  readonly error: Locator;

  // Save.
  readonly saveButton: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.preview = page.getByTestId("settings-preview");
    this.root = page.getByTestId("settings-page");
    this.form = page.getByTestId("settings-form");
    this.currencySelect = page.getByTestId("settings-currency");
    this.localeSelect = page.getByTestId("settings-locale");
    this.emailAlertsCheckbox = page.getByTestId("settings-email-alerts");
    this.statementEmailsCheckbox = page.getByTestId(
      "settings-statement-emails",
    );
    this.saved = page.getByTestId("settings-saved");
    this.error = page.getByTestId("settings-error");
    this.saveButton = page.getByTestId("settings-save");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/settings${query}`);
  }
}
