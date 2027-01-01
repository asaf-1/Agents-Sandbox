// One support ticket's screen (/app/support/:id).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class TicketPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // Back to the inbox for staff, or to Support.
  readonly status: Locator;
  readonly solveButton: Locator;

  // No such ticket, or not theirs.
  readonly notFound: Locator;

  // Mark solved failed.
  readonly solveError: Locator;

  // The transaction it is about.
  readonly transaction: Locator;

  // The messages, staff ones marked.
  readonly thread: Locator;

  // Reply, or a note that a demo ticket is read only.
  readonly replyForm: Locator;
  readonly replyInput: Locator;
  readonly replyError: Locator;
  readonly replySendButton: Locator;
  readonly readonly: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allMessages: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("ticket-page");
    this.status = page.getByTestId("ticket-status");
    this.solveButton = page.getByTestId("ticket-solve");
    this.notFound = page.getByTestId("ticket-not-found");
    this.solveError = page.getByTestId("ticket-solve-error");
    this.transaction = page.getByTestId("ticket-transaction");
    this.thread = page.getByTestId("ticket-thread");
    this.replyForm = page.getByTestId("ticket-reply-form");
    this.replyInput = page.getByTestId("ticket-reply");
    this.replyError = page.getByTestId("ticket-reply-error");
    this.replySendButton = page.getByTestId("ticket-reply-send");
    this.readonly = page.getByTestId("ticket-readonly");
    this.allMessages = page.locator('[data-testid^="ticket-message-"]');
  }

  // Opens the screen of one id, with a query such as "?runKey=..." when given.
  async goto(id: string, query = ""): Promise<void> {
    await this.page.goto(`/app/support/${id}${query}`);
  }

  // The messages, staff ones marked.
  message(messageId: string): Locator {
    return this.page.getByTestId(`ticket-message-${messageId}`);
  }
}
