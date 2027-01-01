// Freezing a card on the phone (Part 5 of md/plans/mobile-app-plan.md): the
// Freeze switch on the Cards tab freezes the test's own card at the bank, and
// switching it back unfreezes it.

// The run key; scrolling; signing in; the customer, their card and the
// bank's view of it; the result block; the screens.
import { uniqueRunKey } from "../../../../framework/helpers/testData";
import { scrollTo } from "../../../../framework/mobile/android";
import { signInOnPhone } from "../../../../framework/mobile/app";
import {
  accountsOf,
  cardsOf,
  type Customer,
  issueCard,
  signUpCustomer,
} from "../../../../framework/mobile/bankApi";
import { expected, step } from "../../../../framework/mobile/resultBlock";
import { CardsPage } from "../../../../framework/mobile/pom/money/CardsPage";
import { Tabs } from "../../../../framework/mobile/pom/shell/Tabs";

// The screens, found by their testIDs.
const cards = new CardsPage();
const tabs = new Tabs();

// Waits until the bank has the card in this state (the app's call lands a
// moment after the tap).
async function bankSays(customer: Customer, cardId: string, status: string) {
  await driver.waitUntil(
    async () =>
      (await cardsOf(customer)).find((card) => card.id === cardId)?.status ===
      status,
    { timeoutMsg: `the bank never had the card ${status}` },
  );
}

describe("Freezing a card on the phone app", () => {
  it("the Freeze switch freezes the card at the bank, and switching it back unfreezes it", async () => {
    expected(
      "the switch turns on and the bank says frozen; turned off, the bank says active again",
    );

    // The customer with a card of their own on Checking.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking] = (await accountsOf(customer)).accounts;
    const card = await step("issue a card on Checking by API", () =>
      issueCard(customer, checking.id),
    );
    await signInOnPhone(customer, uniqueRunKey("mobile-card-freeze"));

    // The Cards tab, the card's switch off.
    await step("open Cards; the card's switch is off", async () => {
      await tabs.cards.click();
      await cards.page.waitForDisplayed();
      await scrollTo(cards.freeze(card.id));
      await expect(cards.freeze(card.id)).toHaveAttribute("checked", "false", {
        message: "a new card is not frozen",
      });
    });

    // On: frozen in the app and at the bank.
    await step("switch it on; the bank says frozen", async () => {
      await cards.freeze(card.id).click();
      await expect(cards.freeze(card.id)).toHaveAttribute("checked", "true", {
        message: "the switch shows the card frozen",
      });
      await bankSays(customer, card.id, "frozen");
    });

    // Off: active again.
    await step("switch it off; the bank says active", async () => {
      await cards.freeze(card.id).click();
      await expect(cards.freeze(card.id)).toHaveAttribute("checked", "false", {
        message: "the switch shows the card unfrozen",
      });
      await bankSays(customer, card.id, "active");
    });
  });
});
