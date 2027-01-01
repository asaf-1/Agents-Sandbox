// The Practice guide screen (/app/practice).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class PracticePage {
  readonly page: Page;

  // More of it.
  readonly saveNote: Locator;
  readonly saveYours: Locator;
  readonly saveSignupLink: Locator;
  readonly ownAccountNote: Locator;
  readonly dateNote: Locator;

  // The screen.
  readonly root: Locator;

  // The way to the list itself.
  readonly goProgressLink: Locator;

  // How to hunt.
  readonly how: Locator;

  // What the levels mean.
  readonly levels: Locator;

  // The numbered steps.
  readonly steps: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.saveNote = page.getByTestId("practice-save-note");
    this.saveYours = page.getByTestId("practice-save-yours");
    this.saveSignupLink = page.getByTestId("practice-save-signup");
    this.ownAccountNote = page.getByTestId("practice-own-account-note");
    this.dateNote = page.getByTestId("practice-date-note");
    this.root = page.getByTestId("practice-page");
    this.goProgressLink = page.getByTestId("practice-go-progress");
    this.how = page.getByTestId("practice-how");
    this.levels = page.getByTestId("practice-levels");
    this.steps = this.how.locator("ol > li");
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/practice${query}`);
  }
}
