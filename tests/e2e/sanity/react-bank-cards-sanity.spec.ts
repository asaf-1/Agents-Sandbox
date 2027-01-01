// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, moneyAccounts } from "../../../framework/helpers/bank";
// The id at the end of a row's test id.
import { idFromTestId } from "../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { CardsPage } from "../../../framework/pom/money/CardsPage";

// The sanity test of the Cards screen (/app/bank/cards): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-cards-smoke.spec.ts.

test("the Cards screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: a card is made; its details open and close; the limit saves; the shop drop-down and Pay work; Freeze and Unfreeze switch it",
  );
  const cardsPage = new CardsPage(page);
  let id = "";

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Cards Screen");
  const [checking] = (await moneyAccounts(page.request)).accounts;

  await cardsPage.goto();

  await test.step("Get a card makes one", async () => {
    await cardsPage.getButton(checking.id).click();
    await expect(cardsPage.allCards, "one card").toHaveCount(1);
    id = await idFromTestId(cardsPage.allCards, "card-");
    await expect(cardsPage.status(id), "it is Active").toHaveText("Active");
  });

  await test.step("Show details opens and closes the full number", async () => {
    await cardsPage.detailsButton(id).click();
    await expect(cardsPage.number(id), "the full number shows").toBeVisible();
    await cardsPage.detailsButton(id).click();
    await expect(cardsPage.detailsPanel(id), "and hides again").toHaveCount(0);
  });

  await test.step("the limit, the shop drop-down and Pay", async () => {
    await cardsPage.limitInput(id).fill("200");
    await cardsPage.limitSaveButton(id).click();
    await expect(cardsPage.limit(id), "the new limit shows").toContainText(
      "$200.00",
    );
    await cardsPage.spendMerchantSelect(id).selectOption("Bay Books");
    await expect(
      cardsPage.spendMerchantSelect(id),
      "the shop is picked",
    ).toHaveValue("Bay Books");
    await cardsPage.spendAmountInput(id).fill("5");
    await cardsPage.spendSubmitButton(id).click();
    await expect(cardsPage.spendResult(id), "the card pays").toHaveText(
      "Approved: $5.00 at Bay Books.",
    );
    await expect(cardsPage.chargesTable(id), "and lists it").toContainText(
      "Bay Books",
    );
  });

  await test.step("Freeze and Unfreeze", async () => {
    await cardsPage.freezeButton(id).click();
    await expect(cardsPage.status(id), "the card is frozen").toHaveText(
      "Frozen",
    );
    await cardsPage.freezeButton(id).click();
    await expect(cardsPage.status(id), "and active again").toHaveText("Active");
  });
});
