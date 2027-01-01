// The Profile screen (/app/profile).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class ProfilePage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // More of it.
  readonly editLink: Locator;

  // Loading.
  readonly loading: Locator;

  // A welcome after sign-up, or "saved" after an edit.
  readonly welcome: Locator;
  readonly saved: Locator;

  // Two cards.
  readonly name: Locator;
  readonly email: Locator;
  readonly role: Locator;
  readonly memberSince: Locator;
  readonly demoNote: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("profile-page");
    this.editLink = page.getByTestId("profile-edit-link");
    this.loading = page.getByTestId("profile-loading");
    this.welcome = page.getByTestId("profile-welcome");
    this.saved = page.getByTestId("profile-saved");
    this.name = page.getByTestId("profile-name");
    this.email = page.getByTestId("profile-email");
    this.role = page.getByTestId("profile-role");
    this.memberSince = page.getByTestId("profile-member-since");
    this.demoNote = page.getByTestId("profile-demo-note");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/profile${query}`);
  }

  // One part, by its id.
  field(id: string): Locator {
    return this.page.getByTestId(`profile-${id}`);
  }
}
