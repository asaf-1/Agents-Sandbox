// A new person in the bank's phone app, from the first tap to coming back
// another day (Asaf, 2026-12-20: "the create new user e2e workflow and other
// scenarios … for the bank … and thier apps"). The same on the website:
// tests/e2e/functional/positive/react-bank-new-user-flow.spec.ts. Every mistake
// in the form is in new-user-negative.spec.ts.

// A unique email, the test password and run key; closing and opening the app; the
// bank's own answers; the result block; the shared steps; the screens.
import {
  PASSWORD,
  uniqueEmail,
  uniqueRunKey,
} from "../../../../framework/helpers/testData";
import { bringAppBack, closeApp } from "../../../../framework/mobile/android";
import {
  accountsOf,
  signInAnswer,
  signInCustomer,
  usd,
} from "../../../../framework/mobile/bankApi";
import { expected, fact, step } from "../../../../framework/mobile/resultBlock";
import { openCreateAccount, signOut } from "../../../../framework/mobile/steps";
import { HomePage } from "../../../../framework/mobile/pom/home/HomePage";
import { LoginPage } from "../../../../framework/mobile/pom/auth/LoginPage";
import { PayHomePage } from "../../../../framework/mobile/pom/money/PayHomePage";
import { SignUpPage } from "../../../../framework/mobile/pom/auth/SignUpPage";
import { Tabs } from "../../../../framework/mobile/pom/shell/Tabs";
import { TransferPage } from "../../../../framework/mobile/pom/money/TransferPage";

// The screens, found by their testIDs.
const login = new LoginPage();
const signUp = new SignUpPage();
const home = new HomePage();
const tabs = new Tabs();
const pay = new PayHomePage();
const transfer = new TransferPage();

describe("A new customer in the bank's phone app", () => {
  it("creates an account, sends money, signs out, and finds everything as they left it", async () => {
    expected(
      "Home greets the new customer, with the bank's own total; $25.00 goes from Checking to Savings; the app closed and opened again is still signed in; after signing out a wrong password is refused, and the right one shows the same balances",
    );
    const email = uniqueEmail("mobile-new");
    fact("email", email);
    await openCreateAccount(uniqueRunKey("mobile-new-user"));
    await step("fill the form and create the account", async () => {
      await signUp.signUp("Phone Newcomer", email, PASSWORD);
      await expect(home.greeting).toHaveText("Hi, Phone", {
        message: "signed in at once, greeted by first name",
      });
    });

    // The same account, as the bank has it.
    const customer = await signInCustomer(email, PASSWORD);
    const { accounts, totalCents } = await accountsOf(customer);
    const [checking, savings] = accounts;
    await step("Home shows the money the bank gave them", async () => {
      await expect(home.total).toHaveText(usd(totalCents), {
        message: "the total is the bank's",
      });
    });

    const amountCents = 2500;
    await step("send $25.00 to their own Savings", async () => {
      await tabs.pay.click();
      await pay.transfer.click();
      await transfer.fill(savings.number, "25");
      await transfer.review.click();
      await transfer.confirm.click();
      await expect(transfer.receiptAmount).toHaveText(usd(amountCents), {
        message: "the receipt shows the amount",
      });
      await transfer.done.click();
      await tabs.home.click();
    });

    // Both balances on Home, which must say the same every time.
    const showsBoth = async (when: string) => {
      await expect(home.balance(checking.id)).toHaveText(
        usd(checking.balanceCents - amountCents),
        { message: `Checking is $25.00 lower ${when}` },
      );
      await expect(home.balance(savings.id)).toHaveText(
        usd(savings.balanceCents + amountCents),
        { message: `Savings is $25.00 higher ${when}` },
      );
    };
    await step("close the app and open it again", async () => {
      await showsBoth("after the transfer");
      await closeApp();
      await bringAppBack();
      await showsBoth("in the app opened again, still signed in");
    });

    await signOut();
    await step("a wrong password is refused", async () => {
      const wrong = `${PASSWORD}-wrong`;
      const bank = await signInAnswer(email, wrong);
      await login.signIn(email, wrong);
      await expect(login.error).toHaveText(bank.message, {
        message: "the app shows the bank's own message",
      });
    });
    await step("sign in again: everything is as it was", async () => {
      await login.signIn(email, PASSWORD);
      await expect(home.greeting).toHaveText("Hi, Phone", {
        message: "the account works another day",
      });
      await showsBoth("after signing in again");
    });
  });
});
