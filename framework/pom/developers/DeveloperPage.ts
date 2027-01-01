// The Developer screen, with the API keys (/app/developer).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class DeveloperPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // A demo account.
  readonly demoNote: Locator;

  // The form.
  readonly form: Locator;

  // The name and scope.
  readonly nameInput: Locator;
  readonly scopeSelect: Locator;

  // What each scope may do, and the rate limit.
  readonly rateLimit: Locator;

  // What went wrong.
  readonly error: Locator;
  readonly createButton: Locator;

  // The key just made.
  readonly fresh: Locator;
  readonly token: Locator;
  readonly tokenCopyButton: Locator;
  readonly tokenDoneButton: Locator;
  readonly example: Locator;

  // No keys yet.
  readonly empty: Locator;

  // The keys table, with Revoke on active keys.
  readonly listTable: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allRows: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("developer-page");
    this.demoNote = page.getByTestId("keys-demo-note");
    this.form = page.getByTestId("key-form");
    this.nameInput = page.getByTestId("key-name");
    this.scopeSelect = page.getByTestId("key-scope");
    this.rateLimit = page.getByTestId("keys-rate-limit");
    this.error = page.getByTestId("key-error");
    this.createButton = page.getByTestId("key-create");
    this.fresh = page.getByTestId("key-fresh");
    this.token = page.getByTestId("key-token");
    this.tokenCopyButton = page.getByTestId("key-token-copy");
    this.tokenDoneButton = page.getByTestId("key-token-done");
    this.example = page.getByTestId("key-example");
    this.empty = page.getByTestId("keys-empty");
    this.listTable = page.getByTestId("keys-list");
    this.allRows = page.locator('[data-testid^="key-row-"]');
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/developer${query}`);
  }

  // The keys table, with Revoke on active keys.
  row(keyId: string): Locator {
    return this.page.getByTestId(`key-row-${keyId}`);
  }

  status(keyId: string): Locator {
    return this.page.getByTestId(`key-status-${keyId}`);
  }

  revokeButton(keyId: string): Locator {
    return this.page.getByTestId(`key-revoke-${keyId}`);
  }
}
