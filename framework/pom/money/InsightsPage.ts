// The Insights page (/app/insights, md/plans/insights-service-plan.md, Part
// 3): the account dropdown and the month, the how-it-works note, the four
// cards (spending by type, money in and out, this month against last month,
// top payees), and the screens for nothing spent, not available and signed
// out. A plain page object: the self-healing base (SelfHealingPage) is for
// the older pages that carry a page profile and a contract.

// Playwright's checks, and the types for a locator and a page.
import { expect, type Locator, type Page } from "@playwright/test";

// The spending types, in the order the page shows them.
export const INSIGHTS_TYPES = [
  "bills",
  "shop",
  "cards",
  "coins",
  "transfers",
] as const;
export type InsightsTypeName = (typeof INSIGHTS_TYPES)[number];

// The page's parts, and the few actions the tests repeat.
export class InsightsPage {
  readonly page: Page;
  // The parts the tests read.
  readonly heading: Locator;
  readonly account: Locator;
  readonly month: Locator;
  readonly how: Locator;
  readonly cards: Locator;
  readonly total: Locator;
  readonly moneyIn: Locator;
  readonly moneyOut: Locator;
  readonly net: Locator;
  readonly foot: Locator;
  readonly empty: Locator;
  readonly unavailable: Locator;
  readonly reason: Locator;
  readonly retry: Locator;
  readonly signInPrompt: Locator;

  // The rest of the screen's parts.
  readonly spending: Locator;
  readonly flow: Locator;
  readonly compare: Locator;
  // An arrow for the change, not words, coloured by its sign.
  readonly insightsPayees: Locator;
  readonly payeesEmpty: Locator;

  // The screen.
  readonly root: Locator;

  // The bank didn't answer.
  readonly error: Locator;
  readonly loading: Locator;

  // The choices in the account drop-down.
  readonly accountOptions: Locator;

  // Finds each part by its data-testid.
  constructor(page: Page) {
    this.page = page;
    this.heading = page.getByTestId("app-heading");
    this.account = page.getByTestId("insights-account");
    this.month = page.getByTestId("insights-month");
    this.how = page.getByTestId("insights-how");
    this.cards = page.getByTestId("insights-cards");
    this.total = page.getByTestId("insights-total");
    this.moneyIn = page.getByTestId("insights-in");
    this.moneyOut = page.getByTestId("insights-out");
    this.net = page.getByTestId("insights-net");
    this.foot = page.getByTestId("insights-foot");
    this.empty = page.getByTestId("insights-empty");
    this.unavailable = page.getByTestId("insights-unavailable");
    this.reason = page.getByTestId("insights-reason");
    this.retry = page.getByTestId("insights-retry");
    this.signInPrompt = page.getByTestId("signin-prompt");
    this.spending = page.getByTestId("insights-spending");
    this.flow = page.getByTestId("insights-flow");
    this.compare = page.getByTestId("insights-compare");
    this.insightsPayees = page.getByTestId("insights-payees");
    this.payeesEmpty = page.getByTestId("insights-payees-empty");
    this.root = page.getByTestId("insights-page");
    this.error = page.getByTestId("insights-error");
    this.loading = page.getByTestId("insights-loading");
    this.accountOptions = this.account.locator("option");
  }

  // Opens the page, with a test's run key when it has one (the page and its
  // calls then carry it, and so do the planted faults armed for it), and
  // waits for its heading.
  async goto(runKey?: string) {
    await this.page.goto(
      runKey
        ? `/app/insights?runKey=${encodeURIComponent(runKey)}`
        : "/app/insights",
    );
    await expect(this.heading, "the Insights page is open").toHaveText(
      "Insights",
    );
  }

  // Waits until the cards show this account's numbers ("all" or an id), not
  // the last account's still on screen.
  async waitForNumbers(account = "all") {
    await expect(
      this.cards,
      `the cards show the numbers for ${account}`,
    ).toHaveAttribute("data-account", account);
    await expect(this.cards, "and they are not still loading").toHaveAttribute(
      "aria-busy",
      "false",
    );
  }

  // Picks an account in the dropdown (an id, or "all") and waits for its
  // numbers.
  async pickAccount(account: string) {
    await this.account.selectOption(account);
    await this.waitForNumbers(account);
  }

  // A type's bar row, its amount, its name (a link), and its line in the
  // comparison.
  typeRow(type: InsightsTypeName): Locator {
    return this.page.getByTestId(`insights-type-${type}`);
  }
  typeAmount(type: InsightsTypeName): Locator {
    return this.page.getByTestId(`insights-type-amount-${type}`);
  }
  typeLink(type: InsightsTypeName): Locator {
    return this.page.getByTestId(`insights-type-link-${type}`);
  }
  typeShare(type: InsightsTypeName): Locator {
    return this.page.getByTestId(`insights-type-share-${type}`);
  }
  change(type: InsightsTypeName): Locator {
    return this.page.getByTestId(`insights-change-${type}`);
  }

  // The top payees, most first, and one payee's name link by its text.
  payees(): Locator {
    return this.page.locator(
      '[data-testid^="insights-payee-"]:not([data-testid*="link"]):not([data-testid$="empty"])',
    );
  }
  payeeLink(name: string): Locator {
    return this.page
      .locator('[data-testid^="insights-payee-link-"]')
      .filter({ hasText: name });
  }

  // Every type's amount as the page prints it, by type.
  async typeAmounts(): Promise<Record<InsightsTypeName, string>> {
    const amounts = {} as Record<InsightsTypeName, string>;
    for (const type of INSIGHTS_TYPES) {
      amounts[type] = (await this.typeAmount(type).innerText()).trim();
    }
    return amounts;
  }

  // Every type's share of spending as the page prints it ("40%"), as a
  // number, by type.
  async typeShares(): Promise<Record<InsightsTypeName, number>> {
    const shares = {} as Record<InsightsTypeName, number>;
    for (const type of INSIGHTS_TYPES) {
      shares[type] = Number.parseInt(
        (await this.typeShare(type).innerText()).trim(),
        10,
      );
    }
    return shares;
  }

  // One part, by its id.
  insightsCompare(type: string): Locator {
    return this.page.getByTestId(`insights-compare-${type}`);
  }

  // An arrow for the change, not words, coloured by its sign.
  payee(id: string): Locator {
    return this.page.getByTestId(`insights-payee-${id}`);
  }

  // An arrow for the change, not words, coloured by its sign.
  insightsPayeeLink(id: string): Locator {
    return this.page.getByTestId(`insights-payee-link-${id}`);
  }

  // A link in the empty month's note.
  emptyLink(name: string): Locator {
    return this.empty.getByRole("link", { name });
  }

  // A kind of spending's change, when it went this way.
  changeGoing(type: InsightsTypeName, way: "more" | "same"): Locator {
    return this.change(type).locator(`[data-direction="${way}"]`);
  }

  // The arrow or the dash in a change.
  arrowIn(change: Locator): Locator {
    return change.locator(".insights-arrow");
  }
}
