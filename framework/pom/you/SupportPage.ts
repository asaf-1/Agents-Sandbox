// The Support screen (/app/support).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class SupportPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // A demo account.
  readonly demoNote: Locator;
  readonly demoSignupLink: Locator;

  // The form.
  readonly form: Locator;

  // The transaction it is about.
  readonly about: Locator;

  // The subject, with its error.
  readonly subjectInput: Locator;
  readonly subjectError: Locator;

  // The message, with its error.
  readonly bodyInput: Locator;
  readonly bodyError: Locator;

  // Any other error.
  readonly error: Locator;
  readonly submitButton: Locator;

  // The customer's tickets, each linking to its page.
  readonly ticketsEmpty: Locator;
  readonly ticketsList: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allLinks: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("support-page");
    this.demoNote = page.getByTestId("support-demo-note");
    this.demoSignupLink = page.getByTestId("support-demo-signup");
    this.form = page.getByTestId("ticket-form");
    this.about = page.getByTestId("ticket-about");
    this.subjectInput = page.getByTestId("ticket-subject");
    this.subjectError = page.getByTestId("ticket-subject-error");
    this.bodyInput = page.getByTestId("ticket-body");
    this.bodyError = page.getByTestId("ticket-body-error");
    this.error = page.getByTestId("ticket-error");
    this.submitButton = page.getByTestId("ticket-submit");
    this.ticketsEmpty = page.getByTestId("tickets-empty");
    this.ticketsList = page.getByTestId("tickets-list");
    this.allLinks = page.locator('[data-testid^="ticket-link-"]');
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/support${query}`);
  }

  // The customer's tickets, each linking to its page.
  link(ticketId: string): Locator {
    return this.page.getByTestId(`ticket-link-${ticketId}`);
  }
}
