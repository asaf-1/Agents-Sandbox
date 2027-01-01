// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, balances, accounts, sign in, sign up.
import {
  balanceOf,
  moneyAccounts,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
import { BankAccountPage } from "../../../../framework/pom/money/BankAccountPage";
import { CardsPage } from "../../../../framework/pom/money/CardsPage";
// Cards in the browser (phase A3): get a card, read its details, set the
// daily limit, pay a merchant, see the decline reasons, freeze and unfreeze;
// and the bank's freeze from the staff page.

test.describe("Cards (/app/bank/cards)", () => {
  // The whole card journey on the Cards page: get one, show and hide its
  // details, set a limit, pay, be declined over the limit and when frozen,
  // and find the purchase in the account history.
  test("get a card, see its details, set a limit, pay, get declined, freeze", async ({
    page,
  }) => {
    expected(
      "an Active masked card; details shown then hidden; limit $500.00; $120.50 approved at Cloud Coffee; $400 declined over the limit; frozen declines; active again; 'Card purchase' in the history",
    );
    const bankAccountPage = new BankAccountPage(page);
    const cardsPage = new CardsPage(page);
    // A new customer with no card yet.
    await signUpCustomer(page.request, "Card Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    fact("checking", checking.id);

    await cardsPage.goto();
    await expect(cardsPage.root).toBeVisible();
    await expect(cardsPage.empty).toBeVisible();
    await cardsPage.getButton(checking.id).click();

    // The new card, masked, Active. Its id comes from the card's test id.
    const card = cardsPage.allCards.first();
    await expect(card).toBeVisible();
    const id = (await card.getAttribute("data-testid"))!.replace("card-", "");
    fact("cardId", id);
    await expect(cardsPage.masked(id)).toHaveText(/^•••• •••• •••• \d{4}$/);
    await expect(cardsPage.status(id)).toHaveText("Active");

    // Details only on request.
    await cardsPage.detailsButton(id).click();
    await expect(cardsPage.number(id)).toHaveText(/^9\d{3} \d{4} \d{4} \d{4}$/);
    await expect(cardsPage.cvv(id)).toHaveText(/^\d{3}$/);
    await cardsPage.detailsButton(id).click();
    await expect(cardsPage.number(id)).toHaveCount(0);

    // A limit of the customer's choosing.
    await cardsPage.limitInput(id).fill("500");
    await cardsPage.limitSaveButton(id).click();
    await expect(cardsPage.limit(id)).toContainText("Daily limit $500.00");

    // Pay within it.
    await cardsPage.spendMerchantSelect(id).selectOption("Cloud Coffee");
    await cardsPage.spendAmountInput(id).fill("120.50");
    await cardsPage.spendSubmitButton(id).click();
    await expect(cardsPage.spendResult(id)).toHaveText(
      "Approved: $120.50 at Cloud Coffee.",
    );
    await expect(cardsPage.spent(id)).toHaveText("$120.50");
    await expect(cardsPage.chargesTable(id)).toContainText("Cloud Coffee");
    expect(await balanceOf(page.request, checking.id)).toBe(
      checking.balanceCents - 12_050,
    );

    // Past the day's limit.
    await cardsPage.spendAmountInput(id).fill("400");
    await cardsPage.spendSubmitButton(id).click();
    await expect(cardsPage.spendResult(id)).toContainText(
      "Declined: This would take today's spending past the card's daily limit.",
    );
    await expect(cardsPage.spent(id)).toHaveText("$120.50");

    // Frozen.
    await cardsPage.freezeButton(id).click();
    await expect(cardsPage.status(id)).toHaveText("Frozen");
    await cardsPage.spendAmountInput(id).fill("5");
    await cardsPage.spendSubmitButton(id).click();
    await expect(cardsPage.spendResult(id)).toContainText(
      "Declined: The card is frozen.",
    );
    await cardsPage.freezeButton(id).click();
    await expect(cardsPage.status(id)).toHaveText("Active");

    // The purchase is in the account's history too.
    await bankAccountPage.goto(checking.id);
    await expect(bankAccountPage.root).toContainText("Card purchase");
  });
});
