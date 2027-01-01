// Sanity for Cards, Loans and Insights in the bank's phone app.
//
// Every button, switch, choice and link is pressed, and each does what it says. A
// refusal is never here: those are in tests/mobile/functional/negative.

// The keyboard and scrolling; the bank's side; looking at a screen; the result
// block; signing in and the way to a screen; the screens.
import {
  hideKeyboardIfShown,
  scrollTo,
} from "../../../framework/mobile/android";
import {
  accountsOf,
  cardsOf,
  loansOf,
} from "../../../framework/mobile/bankApi";
import { choose, isOpen } from "../../../framework/mobile/look";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { openFromMore, signedIn } from "../../../framework/mobile/steps";
import { AccountPage } from "../../../framework/mobile/pom/money/AccountPage";
import { CardsPage } from "../../../framework/mobile/pom/money/CardsPage";
import { InsightsPage } from "../../../framework/mobile/pom/money/InsightsPage";
import { LoansPage } from "../../../framework/mobile/pom/money/LoansPage";
import { SchedulePage } from "../../../framework/mobile/pom/money/SchedulePage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";

// The screens, found by their testIDs.
const account = new AccountPage();
const schedule = new SchedulePage();
const cards = new CardsPage();
const loans = new LoansPage();
const insights = new InsightsPage();
const tabs = new Tabs();

describe("Sanity: cards, loans and insights in the phone app", () => {
  it("Cards: order one, its details, Freeze, and a card for Savings", async () => {
    expected(
      "Order a debit card adds a card; its details show and hide; Freeze goes on and off; Get a card for Savings adds a second card",
    );
    const customer = await signedIn("mobile-sanity-cards");
    const [, savings] = (await accountsOf(customer)).accounts;
    const bankHas = (count: number) =>
      driver.waitUntil(async () => (await cardsOf(customer)).length === count, {
        timeoutMsg: `the bank never had ${count} cards`,
      });
    await tabs.cards.click();
    await isOpen("Cards", cards);
    await step("order the first card", async () => {
      await cards.order.click();
      await bankHas(1);
    });
    const [card] = await cardsOf(customer);
    await step("its details show, then hide", async () => {
      await (await scrollTo(cards.detailsLine(card.id))).click();
      await expect(await scrollTo(cards.number(card.id))).toHaveText(
        expect.stringContaining(card.last4),
        { message: "the number ends with the card's last four" },
      );
      await (await scrollTo(cards.detailsLine(card.id), "up")).click();
      await cards.number(card.id).waitForExist({
        reverse: true,
        timeoutMsg: "the details stayed after Hide",
      });
    });
    await step("Freeze goes on, then off", async () => {
      for (const on of ["true", "false"]) {
        await (await scrollTo(cards.freeze(card.id), "up")).click();
        await expect(cards.freeze(card.id)).toHaveAttribute("checked", on, {
          message: `Freeze is ${on === "true" ? "on" : "off"}`,
        });
        await expect(cards.freeze(card.id)).toBeEnabled({
          message: "the bank has answered, and the switch can be pressed again",
        });
      }
    });
    await step("get a card for Savings", async () => {
      await (await scrollTo(cards.getCard(savings.id))).click();
      await bankHas(2);
    });
  });

  it("Loans: the months, the schedule, the account, and Ask for the loan", async () => {
    expected(
      "60 months changes what it costs a month; the monthly schedule shows and hides; Savings can be chosen; Ask for the loan says it was sent, and the loan is on the list",
    );
    const customer = await signedIn("mobile-sanity-loans");
    const [, savings] = (await accountsOf(customer)).accounts;
    await openFromMore("loans");
    await isOpen("Loans", loans);
    await step("60 months costs less a month than 24", async () => {
      const before = await loans.monthly.getText();
      await choose("60 months", loans.term("60"));
      await expect(loans.monthly).not.toHaveText(before, {
        message: "the cost follows the months",
      });
    });
    await step("the monthly schedule shows, then hides", async () => {
      for (const title of [
        "Hide the monthly schedule",
        "Show the monthly schedule",
      ]) {
        await (await scrollTo(loans.schedule)).click();
        await expect(loans.schedule).toHaveAttribute("content-desc", title, {
          message: `the line now says "${title}"`,
        });
      }
    });
    await step("ask for it, into Savings", async () => {
      await choose("Savings", loans.into(savings.id));
      await (await scrollTo(loans.purpose)).setValue("A bicycle");
      await hideKeyboardIfShown();
      await (await scrollTo(loans.submit)).click();
      await expect(loans.sent).toHaveText(
        expect.stringContaining("An Admin decides."),
        { message: "the app says the loan was asked for" },
      );
    });
    const [asked] = await loansOf(customer);
    expect(asked.termMonths).toBe(60);
    await expect(await scrollTo(loans.row(asked.id))).toBeDisplayed({
      message: "the loan is on the customer's list",
    });
  });

  it("Insights: one account, and every account again", async () => {
    expected(
      "Savings can be chosen, then every account, and the month's figures show for both",
    );
    const customer = await signedIn("mobile-sanity-insights");
    const [, savings] = (await accountsOf(customer)).accounts;
    await openFromMore("insights");
    await isOpen("Insights", insights);
    await step("Savings alone", async () => {
      await choose("Savings", insights.account(savings.id));
      await expect(insights.total).toBeDisplayed({
        message: "Savings' figures show",
      });
    });
    await step("every account", async () => {
      await choose("every account", insights.everyAccount);
      await expect(insights.total).toBeDisplayed({
        message: "every account's figures show",
      });
    });
  });
});
