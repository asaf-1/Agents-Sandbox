// Sanity for the screens before signing in, in the bank's phone app: Sign in, Create
// an account and Update required.
//
// Every button, switch, choice and link is pressed, and each does what it says. A
// refusal is never here: those are in tests/mobile/functional/negative.

// A unique email, the test password and run key; the keyboard and scrolling; opening
// the app; the bank's side; looking at a screen; the result block; the shared steps;
// the screens.
import {
  PASSWORD,
  uniqueEmail,
  uniqueRunKey,
} from "../../../framework/helpers/testData";
import {
  hideKeyboardIfShown,
  scrollTo,
} from "../../../framework/mobile/android";
import { openWithRunKey } from "../../../framework/mobile/app";
import { signUpCustomer } from "../../../framework/mobile/bankApi";
import { backTo, isOpen } from "../../../framework/mobile/look";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import {
  onBankThatNeedsNewerApp,
  openCreateAccount,
} from "../../../framework/mobile/steps";
import { HomePage } from "../../../framework/mobile/pom/home/HomePage";
import { LoginPage } from "../../../framework/mobile/pom/auth/LoginPage";
import { SignUpPage } from "../../../framework/mobile/pom/auth/SignUpPage";
import { UpdatePage } from "../../../framework/mobile/pom/auth/UpdatePage";

// The screens, found by their testIDs.
const login = new LoginPage();
const signUp = new SignUpPage();
const update = new UpdatePage();
const home = new HomePage();

describe("Sanity: before signing in, in the phone app", () => {
  it("Sign in: the boxes, Create an account and back, and Sign in", async () => {
    expected(
      "the email shows as typed and the password is hidden; Create an account opens and Back returns; Sign in opens Home",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    await openWithRunKey(uniqueRunKey("mobile-sanity-sign-in"));

    await step("type the email and the password", async () => {
      await login.email.setValue(customer.email);
      await login.password.setValue(customer.password);
      await expect(login.email).toHaveText(customer.email, {
        message: "the email shows as it was typed",
      });
      await expect(login.password).toHaveAttribute("password", "true", {
        message: "the password is hidden",
      });
    });
    await step("Create an account opens, and Back returns", async () => {
      await hideKeyboardIfShown();
      await login.signUpLink.click();
      await isOpen("Create an account", signUp);
      await backTo("Sign in", login);
    });
    await step("Sign in opens Home", async () => {
      await login.signIn(customer.email, customer.password);
      await isOpen("Home", home);
    });
  });

  it("Create an account: the terms switch, Back, and Create account", async () => {
    expected(
      "the terms switch goes on and off; Back returns to Sign in; the form filled in opens Home",
    );
    await openCreateAccount(uniqueRunKey("mobile-sanity-sign-up"));
    await step("the terms switch goes on and off", async () => {
      await signUp.accept.click();
      await expect(signUp.accept).toHaveAttribute("checked", "true", {
        message: "pressed once, it is on",
      });
      await signUp.accept.click();
      await expect(signUp.accept).toHaveAttribute("checked", "false", {
        message: "pressed again, it is off",
      });
    });
    await step(
      "Back returns to Sign in, and the link opens it again",
      async () => {
        await backTo("Sign in", login);
        await login.signUpLink.click();
        await isOpen("Create an account", signUp);
      },
    );
    await step("Create account opens Home", async () => {
      const email = uniqueEmail("mobile-sanity");
      fact("email", email);
      await signUp.signUp("Phone Sanity", email, PASSWORD);
      await expect(home.greeting).toHaveText("Hi, Phone", {
        message: "the new person is signed in",
      });
    });
  });

  it("Update required: Check again asks the bank, and goes on once it serves the app", async () => {
    expected(
      "on a bank that still needs a newer app, Check again stays on Update required; on the run's bank it goes to Sign in",
    );
    await onBankThatNeedsNewerApp(() =>
      step("Check again, while the bank still needs a newer app", async () => {
        await (await scrollTo(update.checkAgain)).click();
        await expect(update.checkAgain).toBeEnabled({
          message: "the bank has answered, and the button can be pressed again",
        });
        await expect(update.page).toBeDisplayed({
          message: "the app stays on Update required",
        });
      }),
    );
    await step("Check again, on a bank that serves this app", async () => {
      await (await scrollTo(update.checkAgain)).click();
      await isOpen("Sign in", login);
    });
  });
});
