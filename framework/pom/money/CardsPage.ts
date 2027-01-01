// The Cards screen (/app/bank/cards).
// One page object, shared by every test that uses it.

// Playwright's types for a locator and a page.
import type { Locator, Page } from "@playwright/test";

export class CardsPage {
  readonly page: Page;

  // The screen.
  readonly root: Locator;

  // A demo account.
  readonly demoNote: Locator;

  // The customer's date, which the daily limit counts.
  readonly today: Locator;

  // Get a card, for each account that has none.
  readonly issue: Locator;
  readonly issueError: Locator;

  // No cards yet.
  readonly empty: Locator;

  // Every row or button of a kind, whatever its id.
  readonly allCards: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.root = page.getByTestId("cards-page");
    this.demoNote = page.getByTestId("cards-demo-note");
    this.today = page.getByTestId("cards-today");
    this.issue = page.getByTestId("cards-issue");
    this.issueError = page.getByTestId("cards-issue-error");
    this.empty = page.getByTestId("cards-empty");
    this.allCards = page.locator('[data-testid^="card-"][data-status]');
  }

  // Opens the screen, with a query such as "?runKey=..." when one is given.
  async goto(query = ""): Promise<void> {
    await this.page.goto(`/app/bank/cards${query}`);
  }

  // One part, by its id.
  card(cardId: string): Locator {
    return this.page.getByTestId(`card-${cardId}`);
  }

  // The account, the masked number, and the status.
  masked(cardId: string): Locator {
    return this.page.getByTestId(`card-masked-${cardId}`);
  }

  status(cardId: string): Locator {
    return this.page.getByTestId(`card-status-${cardId}`);
  }

  // The daily limit, spent today, and the expiry.
  limit(cardId: string): Locator {
    return this.page.getByTestId(`card-limit-${cardId}`);
  }

  spent(cardId: string): Locator {
    return this.page.getByTestId(`card-spent-${cardId}`);
  }

  // Show details, and Freeze or Unfreeze.
  detailsButton(cardId: string): Locator {
    return this.page.getByTestId(`card-details-${cardId}`);
  }

  freezeButton(cardId: string): Locator {
    return this.page.getByTestId(`card-freeze-${cardId}`);
  }

  // Frozen by the bank, or a failed freeze.
  bankFrozen(cardId: string): Locator {
    return this.page.getByTestId(`card-bank-frozen-${cardId}`);
  }

  freezeError(cardId: string): Locator {
    return this.page.getByTestId(`card-freeze-error-${cardId}`);
  }

  // The full number, expiry and CVV, when shown.
  detailsPanel(cardId: string): Locator {
    return this.page.getByTestId(`card-details-panel-${cardId}`);
  }

  number(cardId: string): Locator {
    return this.page.getByTestId(`card-number-${cardId}`);
  }

  expires(cardId: string): Locator {
    return this.page.getByTestId(`card-expires-${cardId}`);
  }

  cvv(cardId: string): Locator {
    return this.page.getByTestId(`card-cvv-${cardId}`);
  }

  // The daily limit, with its error.
  limitForm(cardId: string): Locator {
    return this.page.getByTestId(`card-limit-form-${cardId}`);
  }

  limitInput(cardId: string): Locator {
    return this.page.getByTestId(`card-limit-input-${cardId}`);
  }

  limitError(cardId: string): Locator {
    return this.page.getByTestId(`card-limit-error-${cardId}`);
  }

  limitSaveButton(cardId: string): Locator {
    return this.page.getByTestId(`card-limit-save-${cardId}`);
  }

  // Pay a merchant an amount, with its error.
  spendForm(cardId: string): Locator {
    return this.page.getByTestId(`spend-form-${cardId}`);
  }

  spendMerchantSelect(cardId: string): Locator {
    return this.page.getByTestId(`spend-merchant-${cardId}`);
  }

  spendAmountInput(cardId: string): Locator {
    return this.page.getByTestId(`spend-amount-${cardId}`);
  }

  spendError(cardId: string): Locator {
    return this.page.getByTestId(`spend-error-${cardId}`);
  }

  spendSubmitButton(cardId: string): Locator {
    return this.page.getByTestId(`spend-submit-${cardId}`);
  }

  // The last payment.
  spendResult(cardId: string): Locator {
    return this.page.getByTestId(`spend-result-${cardId}`);
  }

  // The card's purchases.
  chargesEmpty(cardId: string): Locator {
    return this.page.getByTestId(`charges-empty-${cardId}`);
  }

  chargesTable(cardId: string): Locator {
    return this.page.getByTestId(`charges-${cardId}`);
  }

  chargeRow(id: string): Locator {
    return this.page.getByTestId(`charge-row-${id}`);
  }

  // Get a card, for each account that has none.
  getButton(accountId: string): Locator {
    return this.page.getByTestId(`card-get-${accountId}`);
  }
}
