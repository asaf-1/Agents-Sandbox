// The keyboard never hides the form's button (Asaf, 2026-12-20, found in the
// Test Runner app: "the kebord hide the buttons", then "make sure the other app
// also doesnt have the same bug"). On every screen of the bank app with a text
// box, each box is tapped in turn the way a person moves down a form, and the
// box and the button that sends the form must both be in sight above the
// keyboard, with nothing scrolled by hand.

// The run key; the keyboard checks; the app's link and signing in; the
// customer; the result block; the tabs.
import { uniqueRunKey } from "../../framework/helpers/testData";
import {
  hideKeyboardIfShown,
  scrollTo,
  typeDownTheForm,
} from "../../framework/mobile/android";
import { openWithRunKey, signInOnPhone } from "../../framework/mobile/app";
import { coinSymbols, signUpCustomer } from "../../framework/mobile/bankApi";
import { expected, fact, step } from "../../framework/mobile/resultBlock";
import { Tabs } from "../../framework/mobile/screens/Tabs";

// The tab bar, and a screen's Back.
const tabs = new Tabs();
const back = () => $("id=header-back").click();

// Signs a customer of the test's own in.
async function signedIn(name: string) {
  const customer = await step("sign up a customer of this test's own", () =>
    signUpCustomer(),
  );
  await signInOnPhone(customer, uniqueRunKey(name));
  return customer;
}

// Opens a line of the More tab, scrolling to it.
async function openMore(line: string): Promise<void> {
  await tabs.more.click();
  await (await scrollTo(`more-${line}`)).click();
}

describe("The keyboard never hides the form's button in the bank app", () => {
  it("on Sign in and Create account, every box and the button stay in sight", async () => {
    expected(
      "tapping each box of Sign in, then of Create account, the box and the form's button are whole above the keyboard",
    );
    await step("open the app signed out", () =>
      openWithRunKey(uniqueRunKey("mobile-keyboard-signed-out")),
    );
    await step("Sign in: Email, then Password", () =>
      typeDownTheForm(["login-email", "login-password"], "login-submit"),
    );
    await step("Create account: Name, Email, then Password", async () => {
      await $("id=login-signup-link").click();
      await typeDownTheForm(
        ["signup-name", "signup-email", "signup-password"],
        "signup-submit",
      );
    });
  });

  it("on Pay: Transfer, a new payee, Pay a bill, Schedule and Money requests", async () => {
    expected(
      "on each of the five forms under Pay, tapping each box keeps the box and the form's button whole above the keyboard",
    );
    await signedIn("mobile-keyboard-pay");
    await step("Transfer: To, Amount, then Memo", async () => {
      await tabs.pay.click();
      await $("id=pay-transfer").click();
      await typeDownTheForm(
        ["transfer-to-number", "transfer-amount", "transfer-memo"],
        "transfer-review",
      );
      await back();
    });
    await step("Pay a bill, a new payee: Name, then Reference", async () => {
      await $("id=pay-bills").click();
      await typeDownTheForm(["payee-name", "payee-reference"], "payee-add");
    });
    await step("add the payee, so the bill form shows", async () => {
      await $("id=payee-name").setValue("Water Company");
      await $("id=payee-reference").setValue("WATER-20261220");
      await hideKeyboardIfShown();
      await (await scrollTo("payee-add")).click();
      await (await scrollTo("pay-amount", "up")).waitForDisplayed();
    });
    await step("Pay a bill: Amount, then Memo", () =>
      typeDownTheForm(["pay-amount", "pay-memo"], "pay-review"),
    );
    await step("Schedule a payment: Amount, Date, then Memo", async () => {
      await (await scrollTo("sched-new")).click();
      await typeDownTheForm(
        ["sched-amount", "sched-date", "sched-memo"],
        "sched-add",
      );
      await back();
      await back();
    });
    await step("Money requests: From, Amount, then Memo", async () => {
      await $("id=pay-requests").click();
      await typeDownTheForm(
        ["request-from", "request-amount", "request-memo"],
        "request-submit",
      );
    });
  });

  it("under More: Loans, Trade, Wallet, Support, a ticket's reply and Edit profile", async () => {
    expected(
      "on each form under More, tapping each box keeps the box and the form's button whole above the keyboard",
    );
    const customer = await signedIn("mobile-keyboard-more");
    // Loans and Edit profile are taller than the screen: a person scrolls to
    // each box, and while the keyboard is up the button sits in a bar right
    // above it.
    await step("Loans: Amount, then Purpose", async () => {
      await openMore("loans");
      await typeDownTheForm(["loan-amount", "loan-purpose"], "loan-submit", {
        tall: true,
      });
      await back();
    });
    const [symbol] = await coinSymbols(customer);
    fact("coin", symbol);
    await step(`Trade ${symbol}: the amount`, async () => {
      await openMore("markets");
      await $(`id=market-row-${symbol}`).click();
      await $("id=coin-buy").click();
      await typeDownTheForm(["trade-amount"], "trade-quote");
      await back();
      await back();
      await back();
    });
    await step("Wallet, send: Address, then Quantity", async () => {
      await openMore("wallet");
      await typeDownTheForm(
        ["wallet-address", "wallet-quantity"],
        "wallet-preview",
      );
      await back();
    });
    await step("Support: Subject, then Message", async () => {
      await openMore("support");
      await typeDownTheForm(
        ["support-subject", "support-body"],
        "support-submit",
      );
    });
    await step("send it, then the ticket's reply box", async () => {
      await $("id=support-subject").setValue("A question about my card");
      await $("id=support-body").setValue(
        "My card was charged twice for one coffee. Please check.",
      );
      await hideKeyboardIfShown();
      await $("id=support-submit").click();
      await typeDownTheForm(["ticket-reply"], "ticket-send");
      await back();
      await back();
    });
    await step("Edit profile: every box, top to bottom", async () => {
      await openMore("edit-profile");
      await typeDownTheForm(
        [
          "profile-full-name",
          "profile-phone",
          "profile-address",
          "profile-city",
          "profile-postal",
        ],
        "profile-save",
        { tall: true },
      );
    });
  });
});
