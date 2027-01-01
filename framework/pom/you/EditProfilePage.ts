// The Edit profile screen (/app/profile/edit).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class EditProfilePage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // The form.
  readonly form: Locator;

  // The country, with its error.
  readonly countrySelect: Locator;
  readonly countryError: Locator;

  // Any other error from the server.
  readonly editProfileError: Locator;

  // Save changes, and Cancel back to the profile.
  readonly saveButton: Locator;
  readonly cancelLink: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("edit-profile-page");
    this.form = page.getByTestId("edit-profile-form");
    this.countrySelect = page.getByTestId("edit-profile-country");
    this.countryError = page.getByTestId("edit-profile-country-error");
    this.editProfileError = page.getByTestId("edit-profile-error");
    this.saveButton = page.getByTestId("edit-profile-save");
    this.cancelLink = page.getByTestId("edit-profile-cancel");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/profile/edit${query}`);
  }

  // Each text field, with its error.
  field(name: string): Locator {
    return this.page.getByTestId(`edit-profile-${name}`);
  }

  error(name: string): Locator {
    return this.page.getByTestId(`edit-profile-${name}-error`);
  }
}
