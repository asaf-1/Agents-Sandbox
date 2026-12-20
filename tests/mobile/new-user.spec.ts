// A new person in the bank's phone app, from the first tap to coming back
// another day (Asaf, 2026-12-20: "the create new user e2e workflow and other
// scenarios … for the bank … and thier apps"). The same on the website:
// tests/e2e/app/react-bank-new-user-flow.spec.ts.

// A unique email, the test password and run key; the app; scrolling, closing
// and opening; the bank's own answers; the result block; the screens.
import {
  PASSWORD,
  uniqueEmail,
  uniqueRunKey,
} from "../../framework/helpers/testData";
import { openWithRunKey } from "../../framework/mobile/app";
import {
  bringAppBack,
  closeApp,
  scrollTo,
} from "../../framework/mobile/android";
import {
  accountsOf,
  signInAnswer,
  signInCustomer,
  signUpCustomer,
  signUpRefusal,
  usd,
} from "../../framework/mobile/bankApi";
import { expected, fact, step } from "../../framework/mobile/resultBlock";
import { HomeScreen } from "../../framework/mobile/screens/HomeScreen";
import { LoginScreen } from "../../framework/mobile/screens/LoginScreen";
import { ProfileScreen } from "../../framework/mobile/screens/ProfileScreen";
import { SignUpScreen } from "../../framework/mobile/screens/SignUpScreen";
import { Tabs } from "../../framework/mobile/screens/Tabs";
import { TransferScreen } from "../../framework/mobile/screens/TransferScreen";

// The screens, found by their testIDs.
const login = new LoginScreen();
const signUp = new SignUpScreen();
const home = new HomeScreen();
const tabs = new Tabs();
const transfer = new TransferScreen();
const profile = new ProfileScreen();

// Opens the app on Create an account, with a run key of the test's own.
function openCreateAccount(label: string): Promise<void> {
  return step("open the app and go to Create an account", async () => {
    await openWithRunKey(uniqueRunKey(label));
    await login.signUpLink.click();
    await expect(signUp.page).toBeDisplayed({
      message: "the link on Sign in opens Create an account",
    });
  });
}

// Signs out from Profile, at the bottom of its screen.
function signOut(): Promise<void> {
  return step("sign out from Profile", async () => {
    await tabs.openMore("profile");
    await profile.page.waitForDisplayed();
    await (await scrollTo("profile-signout")).click();
    await expect(login.page).toBeDisplayed({
      message: "signing out shows Sign in",
    });
  });
}

describe("A new customer in the bank's phone app", () => {
  it("creates an account, sends money, signs out, and finds everything as they left it", async () => {
    expected(
      "Home greets the new customer, with the bank's own total; $25.00 goes from Checking to Savings; the app closed and opened again is still signed in; after signing out a wrong password is refused, and the right one shows the same balances",
    );
    const email = uniqueEmail("mobile-new");
    fact("email", email);
    await openCreateAccount("mobile-new-user");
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
      await $("id=pay-transfer").click();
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

  it("gets the form wrong in every way, sees the bank's reason each time, and then gets in", async () => {
    expected(
      "a short password, a wrong email, an email somebody has, and no terms: each shows the bank's own reason and stays on the form; everything right opens Home",
    );
    // Somebody who already has an account.
    const somebody = await signUpCustomer("Somebody Else");
    const email = uniqueEmail("mobile-wrong-form");
    const right = { fullName: "Phone Careful", email, password: PASSWORD };
    await openCreateAccount("mobile-wrong-form");

    // Each mistake, with the terms accepted or not. The bank is asked the same
    // from the computer, so the words compared are its own.
    const tries = [
      { what: "a short password", form: { ...right, password: "abc1" } },
      { what: "a wrong email", form: { ...right, email: `${email}@` } },
      { what: "an email taken", form: { ...right, email: somebody.email } },
      { what: "no terms", form: right, terms: false },
    ];
    let accepted = false;
    const send = async (form: typeof right, terms: boolean) => {
      await (await scrollTo("signup-name", "up")).setValue(form.fullName);
      await signUp.email.setValue(form.email);
      await signUp.password.setValue(form.password);
      const accept = await scrollTo("signup-accept");
      if (terms !== accepted) await accept.click();
      accepted = terms;
      await (await scrollTo("signup-submit")).click();
    };
    for (const { what, form, terms = true } of tries) {
      await step(`${what}: the bank's reason shows`, async () => {
        const reason = await signUpRefusal({ ...form, acceptTerms: terms });
        await send(form, terms);
        await expect(await scrollTo("signup-error")).toHaveText(reason, {
          message: `the form says why: ${what}`,
        });
        await expect(home.page).not.toBeExisting({
          message: "nobody is let in",
        });
      });
    }
    await step("everything right: Home opens", async () => {
      await send(right, true);
      await expect(home.greeting).toHaveText("Hi, Phone", {
        message: "the same form lets them in",
      });
    });
  });
});
