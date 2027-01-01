// Smoke for Cards, Loans and Insights in the bank's phone app: each opens with
// every part in its place.
//
// Nothing is pressed but what opens the next screen: what the buttons do is in
// tests/mobile/sanity/money-sanity.spec.ts.

// The run key; signing in; the bank's side; looking at a whole screen; the result
// block; the way to a screen; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import type { Part } from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import {
  accountsOf,
  insightsTypes,
  issueCard,
  signUpCustomer,
} from "../../../framework/mobile/bankApi";
import { backTo, seeWhole } from "../../../framework/mobile/look";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import { openFromMore } from "../../../framework/mobile/steps";
import { CardsPage } from "../../../framework/mobile/pom/money/CardsPage";
import { InsightsPage } from "../../../framework/mobile/pom/money/InsightsPage";
import { LoansPage } from "../../../framework/mobile/pom/money/LoansPage";
import { MorePage } from "../../../framework/mobile/pom/shell/MorePage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";

// The screens, found by their testIDs.
const cards = new CardsPage();
const loans = new LoansPage();
const insights = new InsightsPage();
const more = new MorePage();
const tabs = new Tabs();

describe("Smoke: cards, loans and insights in the phone app", () => {
  it("Cards, Loans and Insights show every part", async () => {
    expected(
      "Cards: the card, its status, Freeze, its details' line, what it spent, and a card for Savings; Loans: the form and its cost; Insights: the accounts, every kind of spending, money in and out; no problem on any",
    );
    // A customer with one card, on Checking.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking, savings] = (await accountsOf(customer)).accounts;
    const card = await issueCard(customer, checking.id);
    const types = await insightsTypes(customer);
    fact("kinds of spending", types);

    await signInOnPhone(customer, uniqueRunKey("mobile-smoke-money"));
    await tabs.cards.click();
    await seeWhole("Cards", cards, cards.problem, [
      ["the card", cards.picture(card.id)],
      ["its status", cards.status(card.id)],
      ["Freeze", cards.freeze(card.id)],
      ["the line to its details", cards.detailsLine(card.id)],
      ["what it spent today", cards.spent(card.id)],
      ["a card for Savings", cards.getCard(savings.id)],
    ]);

    // The cost comes from the bank a moment after the form.
    await openFromMore("loans");
    await loans.monthly.waitForDisplayed();
    await seeWhole("Loans", loans, loans.problem, [
      ["the amount box", loans.amount],
      ["12 months", loans.term("12")],
      ["24 months", loans.term("24")],
      ["36 months", loans.term("36")],
      ["60 months", loans.term("60")],
      ["what it costs a month", loans.monthly],
      ["the yearly rate", loans.apr],
      ["the interest", loans.interest],
      ["what is paid back in all", loans.total],
      ["the monthly schedule's line", loans.schedule],
      ["Checking", loans.into(checking.id)],
      ["Savings", loans.into(savings.id)],
      ["the purpose box", loans.purpose],
      ["Ask for the loan", loans.submit],
      ["no loans yet", loans.none],
    ]);
    await backTo("More", more);

    await openFromMore("insights");
    await seeWhole("Insights", insights, insights.problem, [
      ["every account", insights.everyAccount],
      ["Checking", insights.account(checking.id)],
      ["Savings", insights.account(savings.id)],
      ["what was spent", insights.total],
      ...types.map((type): [string, Part] => [type, insights.type(type)]),
      ["money in", insights.moneyIn],
      ["money out", insights.moneyOut],
      ["what is left over", insights.leftOver],
      ...types.map((type): [string, Part] => [
        `${type} against last month`,
        insights.change(type),
      ]),
      ["no payees this month", insights.noPayees],
    ]);
  });
});
