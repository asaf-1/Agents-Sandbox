// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, balances, accounts, sign in, sign up.
import {
  DEMO,
  moneyAccounts,
  signIn,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
// A sidebar link, with its group opened first if it is shut.
import { navLink } from "../../../../framework/helpers/nav";
// The page objects of the screens used here, shared with the other tests.
import { AdminUsersPage } from "../../../../framework/pom/back-office/AdminUsersPage";
import { CardsPage } from "../../../../framework/pom/money/CardsPage";
import { SignInPrompt } from "../../../../framework/pom/shell/SignInPrompt";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// The refusals of react-bank-cards.spec.ts: one type of test per file.

// Cards in the browser (phase A3): get a card, read its details, set the
// daily limit, pay a merchant, see the decline reasons, freeze and unfreeze;
// and the bank's freeze from the staff page.

// Issues a card on one account through the API, and checks it was made.
async function issueCard(
  request: Parameters<typeof signIn>[0],
  accountId: string,
) {
  const bankApi = new BankApi(request);
  fact("card for", accountId);
  const response = await bankApi.cards.createCard({
    data: { accountId },
  });
  expect(response.status(), await response.text()).toBe(201);
  return (await response.json()).card as { id: string; limitCents: number };
}

test.describe("Cards (/app/bank/cards)", () => {
  // The Admin freezes a card from the staff view; the customer sees
  // "Frozen by the bank" and can't unfreeze it; the Admin unfreezes it.
  test("an Admin freezes a card from the customer's profile, and the customer cannot undo it", async ({
    page,
    request,
    browser,
  }) => {
    expected(
      "the staff dialog shows Active, then 'Frozen by the bank'; the customer sees the same with a disabled freeze button and a note; back to Active",
    );
    const adminUsersPage = new AdminUsersPage(page);
    // A new customer with a card.
    const customer = await signUpCustomer(request, "Frozen Customer");
    const [checking] = (await moneyAccounts(request)).accounts;
    const card = await issueCard(request, checking.id);
    fact("cardId", card.id);

    // The demo Admin opens the customer's profile and freezes the card.
    await signIn(page.request, DEMO.admin);
    await adminUsersPage.goto();
    await adminUsersPage.searchInput.fill(customer.email);
    await adminUsersPage.actionsButton(customer.id).click();
    await adminUsersPage.viewMenuItem(customer.id).click();
    await expect(adminUsersPage.bankUserCardStatus(card.id)).toHaveText(
      "Active",
    );
    await adminUsersPage.bankUserCardFreezeButton(card.id).click();
    await expect(adminUsersPage.bankUserCardStatus(card.id)).toHaveText(
      "Frozen by the bank",
    );

    // The customer's view.
    const theirs = await browser.newContext();
    const theirPage = await theirs.newPage();
    const theirCardsPage = new CardsPage(theirPage);
    await signIn(theirPage.request, customer.email, "practice123");
    await theirCardsPage.goto();
    await expect(theirCardsPage.status(card.id)).toHaveText(
      "Frozen by the bank",
    );
    await expect(theirCardsPage.freezeButton(card.id)).toBeDisabled();
    await expect(theirCardsPage.bankFrozen(card.id)).toBeVisible();
    await theirs.close();

    // And the bank lets go.
    await adminUsersPage.bankUserCardFreezeButton(card.id).click();
    await expect(adminUsersPage.bankUserCardStatus(card.id)).toHaveText(
      "Active",
    );
  });

  // Support sees the card with no freeze button; the demo customer sees a
  // note; a signed-out visitor is asked to sign in.
  test("Support sees cards read-only; a demo customer and a visitor see the notes", async ({
    page,
    request,
  }) => {
    expected(
      "Support: the card in the dialog with no freeze button; demo: the note, no issue button; signed out: the sign-in prompt, and the sidebar link opens /app/bank/cards",
    );
    const pageApi = new BankApi(page.request);
    const adminUsersPage = new AdminUsersPage(page);
    const cardsPage = new CardsPage(page);
    const signInPrompt = new SignInPrompt(page);
    // A new customer with a card.
    const customer = await signUpCustomer(request, "Viewed Customer");
    const [checking] = (await moneyAccounts(request)).accounts;
    const card = await issueCard(request, checking.id);
    fact("cardId", card.id);

    // As Support: the card is there, but no freeze button.
    await signIn(page.request, DEMO.support);
    await adminUsersPage.goto();
    await adminUsersPage.searchInput.fill(customer.email);
    await adminUsersPage.actionsButton(customer.id).click();
    await adminUsersPage.viewMenuItem(customer.id).click();
    await expect(adminUsersPage.bankUserCard(card.id)).toBeVisible();
    await expect(adminUsersPage.bankUserCardFreezeButton(card.id)).toHaveCount(
      0,
    );
    await adminUsersPage.bankUserCloseButton.click();

    // As the demo customer: a note instead of the issue button.
    await signIn(page.request, DEMO.customer);
    await cardsPage.goto();
    await expect(cardsPage.demoNote).toBeVisible();
    await expect(cardsPage.issue).toHaveCount(0);

    // Signed out: the prompt, and the sidebar link still leads here.
    await pageApi.people.bankLogout({ data: {} });
    await cardsPage.goto();
    await expect(signInPrompt.prompt).toBeVisible();
    await page.goto("/app");
    await (await navLink(page, "nav-link-cards")).click();
    await expect(page).toHaveURL(/\/app\/bank\/cards$/);
  });
});
