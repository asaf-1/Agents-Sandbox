// The keyboard never hides the form's button (Asaf, 2026-12-20, found in the
// Test Runner app: "the kebord hide the buttons", then "make sure the other app
// also doesnt have the same bug"). On every screen of the bank app with a text
// box, each box is tapped in turn the way a person moves down a form, and the
// box and the button that sends the form must both be in sight above the
// keyboard, with nothing scrolled by hand.

// The run key; the keyboard checks; the app's link; the coins; the result block;
// the shared steps; the screens with a form.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import {
  hideKeyboardIfShown,
  scrollTo,
  typeDownTheForm,
} from "../../../framework/mobile/android";
import { openWithRunKey } from "../../../framework/mobile/app";
import { coinSymbols } from "../../../framework/mobile/bankApi";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import { openFromMore, signedIn } from "../../../framework/mobile/steps";
import { BillPayPage } from "../../../framework/mobile/pom/money/BillPayPage";
import { CoinPage } from "../../../framework/mobile/pom/exchange/CoinPage";
import { EditProfilePage } from "../../../framework/mobile/pom/you/EditProfilePage";
import { LoansPage } from "../../../framework/mobile/pom/money/LoansPage";
import { LoginPage } from "../../../framework/mobile/pom/auth/LoginPage";
import { MarketsPage } from "../../../framework/mobile/pom/exchange/MarketsPage";
import { PayHomePage } from "../../../framework/mobile/pom/money/PayHomePage";
import { RequestsPage } from "../../../framework/mobile/pom/money/RequestsPage";
import { SchedulePage } from "../../../framework/mobile/pom/money/SchedulePage";
import { SignUpPage } from "../../../framework/mobile/pom/auth/SignUpPage";
import { SupportPage } from "../../../framework/mobile/pom/you/SupportPage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";
import { TicketPage } from "../../../framework/mobile/pom/you/TicketPage";
import { TradePage } from "../../../framework/mobile/pom/exchange/TradePage";
import { TransferPage } from "../../../framework/mobile/pom/money/TransferPage";
import { WalletPage } from "../../../framework/mobile/pom/exchange/WalletPage";

// The screens with a form, found by their testIDs, and a screen's Back.
const tabs = new Tabs();
const login = new LoginPage();
const signUp = new SignUpPage();
const pay = new PayHomePage();
const transfer = new TransferPage();
const bills = new BillPayPage();
const schedule = new SchedulePage();
const requests = new RequestsPage();
const loans = new LoansPage();
const markets = new MarketsPage();
const coin = new CoinPage();
const trade = new TradePage();
const wallet = new WalletPage();
const support = new SupportPage();
const ticket = new TicketPage();
const editProfile = new EditProfilePage();
const back = () => tabs.back.click();

describe("The keyboard never hides the form's button in the bank app", () => {
  it("on Sign in and Create account, every box and the button stay in sight", async () => {
    expected(
      "tapping each box of Sign in, then of Create account, the box and the form's button are whole above the keyboard",
    );
    await step("open the app signed out", () =>
      openWithRunKey(uniqueRunKey("mobile-keyboard-signed-out")),
    );
    await step("Sign in: Email, then Password", () =>
      typeDownTheForm([login.email, login.password], login.submit),
    );
    await step("Create account: Name, Email, then Password", async () => {
      await login.signUpLink.click();
      await typeDownTheForm(
        [signUp.name, signUp.email, signUp.password],
        signUp.submit,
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
      await pay.transfer.click();
      await typeDownTheForm(
        [transfer.to, transfer.amount, transfer.memo],
        transfer.review,
      );
      await back();
    });
    await step("Pay a bill, a new payee: Name, then Reference", async () => {
      await pay.bills.click();
      await typeDownTheForm(
        [bills.payeeName, bills.payeeReference],
        bills.addPayee,
      );
    });
    await step("add the payee, so the bill form shows", async () => {
      await bills.payeeName.setValue("Water Company");
      await bills.payeeReference.setValue("WATER-20261220");
      await hideKeyboardIfShown();
      await (await scrollTo(bills.addPayee)).click();
      await (await scrollTo(bills.amount, "up")).waitForDisplayed();
    });
    await step("Pay a bill: Amount, then Memo", () =>
      typeDownTheForm([bills.amount, bills.memo], bills.review),
    );
    await step("Schedule a payment: Amount, Date, then Memo", async () => {
      await (await scrollTo(bills.schedule)).click();
      await typeDownTheForm(
        [schedule.amount, schedule.date, schedule.memo],
        schedule.submit,
      );
      await back();
      await back();
    });
    await step("Money requests: From, Amount, then Memo", async () => {
      await pay.requests.click();
      await typeDownTheForm(
        [requests.from, requests.amount, requests.memo],
        requests.submit,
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
      await openFromMore("loans");
      await typeDownTheForm([loans.amount, loans.purpose], loans.submit, {
        tall: true,
      });
      await back();
    });
    const [symbol] = await coinSymbols(customer);
    fact("coin", symbol);
    await step(`Trade ${symbol}: the amount`, async () => {
      await openFromMore("markets");
      await markets.coinLine(symbol).click();
      await coin.buy.click();
      await typeDownTheForm([trade.amount], trade.getPrice);
      await back();
      await back();
      await back();
    });
    await step("Wallet, send: Address, then Quantity", async () => {
      await openFromMore("wallet");
      await typeDownTheForm([wallet.address, wallet.quantity], wallet.preview);
      await back();
    });
    await step("Support: Subject, then Message", async () => {
      await openFromMore("support");
      await typeDownTheForm([support.subject, support.body], support.submit);
    });
    await step("send it, then the ticket's reply box", async () => {
      await support.subject.setValue("A question about my card");
      await support.body.setValue(
        "My card was charged twice for one coffee. Please check.",
      );
      await hideKeyboardIfShown();
      await support.submit.click();
      await typeDownTheForm([ticket.reply], ticket.send);
      await back();
      await back();
    });
    await step("Edit profile: every box, top to bottom", async () => {
      await openFromMore("edit-profile");
      await typeDownTheForm(
        [
          editProfile.fullName,
          editProfile.phone,
          editProfile.address,
          editProfile.city,
          editProfile.postalCode,
        ],
        editProfile.save,
        { tall: true },
      );
    });
  });
});
