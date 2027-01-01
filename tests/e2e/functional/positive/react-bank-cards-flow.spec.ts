// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The type of a browser page.
import type { Page } from "@playwright/test";
// The demo Admin's email, and money the way the pages print it (plain values;
// neither calls anything).
import { DEMO, usd } from "../../../../framework/helpers/bank";
// Sign-up and staff sign-in through the forms, the accounts as the Bank page
// shows them, a customer found on Bank users, money read back off the page,
// and the id at the end of a test id.
import {
  accountsOnPage,
  centsOf,
  findOnBankUsers,
  idFromTestId,
  signInStaffWithForm,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { AdminUsersPage } from "../../../../framework/pom/back-office/AdminUsersPage";
import { BankAccountPage } from "../../../../framework/pom/money/BankAccountPage";
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { CardsPage } from "../../../../framework/pom/money/CardsPage";

// Cards, used only through the page (md/plans/ui-only-tests-plan.md, Part A+,
// A15), in both directions: the customer gets and runs their own card, and
// the bank freezes it from Bank users while the customer watches. Screens:
// Cards, the account page, Bank users and its customer dialog.

// The customer gets a card on Checking from the Cards page. Returns the
// card's id, read from its test id.
async function getCard(page: Page, checkingId: string): Promise<string> {
  const cardsPage = new CardsPage(page);
  await cardsPage.goto();
  await expect(cardsPage.empty, "a new customer has no card").toBeVisible();
  await cardsPage.getButton(checkingId).click();
  const card = cardsPage.allCards.first();
  await expect(card, "the new card is shown").toBeVisible();
  const id = await idFromTestId(card, "card-");
  await expect(cardsPage.status(id), "a new card is Active").toHaveText(
    "Active",
  );
  fact("cardId", id);
  return id;
}

test.describe("Cards (UI only)", { tag: "@ui-only" }, () => {
  // The customer's own card, from first use to freeze and back.
  test("get a card, set a limit, pay, be declined over the limit and frozen, unfreeze, and see it in the history", async ({
    page,
  }) => {
    expected(
      "an Active masked card; limit $200.00; $45.00 approved at Cloud Coffee; $300 declined over the limit; frozen declines; Active again; Checking -4500 with a 'Card purchase' line",
    );
    const bankAccountPage = new BankAccountPage(page);
    const bankPage = new BankPage(page);
    const cardsPage = new CardsPage(page);

    const [checking] =
      await test.step("sign up with the form and read Checking", async () => {
        await signUpWithForm(page, "Coffee Lover");
        return accountsOnPage(page);
      });

    let id = "";
    await test.step("get a card on Checking: masked and Active", async () => {
      id = await getCard(page, checking.id);
      await expect(
        cardsPage.masked(id),
        "the number is masked to its last four digits",
      ).toHaveText(/^•••• •••• •••• \d{4}$/);
    });

    await test.step("set a daily limit of $200", async () => {
      await cardsPage.limitInput(id).fill("200");
      await cardsPage.limitSaveButton(id).click();
      await expect(
        cardsPage.limit(id),
        "the card shows the new limit",
      ).toContainText("Daily limit $200.00");
    });

    await test.step("pay $45 at Cloud Coffee", async () => {
      await cardsPage.spendMerchantSelect(id).selectOption("Cloud Coffee");
      await cardsPage.spendAmountInput(id).fill("45");
      await cardsPage.spendSubmitButton(id).click();
      await expect(
        cardsPage.spendResult(id),
        "the purchase is approved",
      ).toHaveText("Approved: $45.00 at Cloud Coffee.");
      await expect(
        cardsPage.chargesTable(id),
        "the card lists the charge",
      ).toContainText("Cloud Coffee");
    });

    await test.step("try $300: declined over the limit", async () => {
      await cardsPage.spendAmountInput(id).fill("300");
      await cardsPage.spendSubmitButton(id).click();
      await expect(
        cardsPage.spendResult(id),
        "the bank says why",
      ).toContainText(
        "Declined: This would take today's spending past the card's daily limit.",
      );
    });

    await test.step("freeze it: a purchase is declined; unfreeze it", async () => {
      await cardsPage.freezeButton(id).click();
      await expect(cardsPage.status(id), "the card is Frozen").toHaveText(
        "Frozen",
      );
      await cardsPage.spendAmountInput(id).fill("5");
      await cardsPage.spendSubmitButton(id).click();
      await expect(
        cardsPage.spendResult(id),
        "a frozen card declines",
      ).toContainText("Declined: The card is frozen.");
      await cardsPage.freezeButton(id).click();
      await expect(cardsPage.status(id), "the card is Active again").toHaveText(
        "Active",
      );
    });

    await test.step("Checking is down by the one purchase, listed in its history", async () => {
      await bankPage.goto();
      await expect(
        bankPage.balance(checking.id),
        "only the approved $45 left Checking",
      ).toHaveText(usd(centsOf(checking.balance) - 4_500));
      await bankPage.viewLink(checking.id).click();
      await expect(
        bankAccountPage.table,
        "the history lists the card purchase",
      ).toContainText("Card purchase");
    });
  });

  // The bank freezes the card from Bank users; the customer can't undo it.
  test("the Admin freezes a card from Bank users, the customer can't undo it, and the Admin lets it go", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "the Admin's dialog shows the card Active, then 'Frozen by the bank'; the customer sees 'Frozen by the bank', a disabled button and the note; after the Admin unfreezes, the customer sees Active",
    );
    const cardsPage = new CardsPage(page);

    let email = "";
    let cardId = "";
    await test.step("the customer signs up and gets a card", async () => {
      email = await signUpWithForm(page, "Watched Cardholder");
      const [checking] = await accountsOnPage(page);
      cardId = await getCard(page, checking.id);
    });

    const adminContext = await browser.newContext({ baseURL });
    const admin = await adminContext.newPage();
    const adminAdminUsersPage = new AdminUsersPage(admin);

    await test.step("the Admin opens the customer on Bank users and freezes the card", async () => {
      await signInStaffWithForm(admin, DEMO.admin);
      const userId = await findOnBankUsers(admin, email);
      await adminAdminUsersPage.actionsButton(userId).click();
      await adminAdminUsersPage.viewMenuItem(userId).click();
      await expect(
        adminAdminUsersPage.bankUserCardStatus(cardId),
        "the Admin sees the card Active",
      ).toHaveText("Active");
      await adminAdminUsersPage.bankUserCardFreezeButton(cardId).click();
      await expect(
        adminAdminUsersPage.bankUserCardStatus(cardId),
        "the Admin froze it",
      ).toHaveText("Frozen by the bank");
    });

    await test.step("the customer sees it frozen by the bank and can't undo it", async () => {
      await page.reload();
      await expect(
        cardsPage.status(cardId),
        "the customer sees who froze it",
      ).toHaveText("Frozen by the bank");
      await expect(
        cardsPage.freezeButton(cardId),
        "the customer's button is disabled",
      ).toBeDisabled();
      await expect(
        cardsPage.bankFrozen(cardId),
        "a note says why",
      ).toBeVisible();
    });

    await test.step("the Admin unfreezes it, and the customer sees Active", async () => {
      await adminAdminUsersPage.bankUserCardFreezeButton(cardId).click();
      await expect(
        adminAdminUsersPage.bankUserCardStatus(cardId),
        "the Admin let it go",
      ).toHaveText("Active");
      await page.reload();
      await expect(
        cardsPage.status(cardId),
        "the customer's card is Active again",
      ).toHaveText("Active");
      await expect(
        cardsPage.freezeButton(cardId),
        "and their button works again",
      ).toBeEnabled();
    });

    await adminContext.close();
  });
});
