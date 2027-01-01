// Signing in with a wrong password on the phone: the app shows the bank's own
// message and stays on Sign in. The right way in is in sign-in.spec.ts.

// The run key; opening the app; the customer and the bank's answer; the result
// block; the screens.
import { uniqueRunKey } from "../../../../framework/helpers/testData";
import { openWithRunKey } from "../../../../framework/mobile/app";
import {
  signInAnswer,
  signUpCustomer,
} from "../../../../framework/mobile/bankApi";
import { expected, fact, step } from "../../../../framework/mobile/resultBlock";
import { HomePage } from "../../../../framework/mobile/pom/home/HomePage";
import { LoginPage } from "../../../../framework/mobile/pom/auth/LoginPage";

// The screens, found by their testIDs.
const login = new LoginPage();
const home = new HomePage();

describe("Signing in on the phone app, refused", () => {
  it("a wrong password shows the bank's own message and stays on Sign in", async () => {
    expected(
      "with a wrong password the app shows the same message the bank gives, and Home never opens",
    );

    // The test's own customer, and the bank's words for a wrong password.
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const wrong = `${customer.password}-wrong`;
    const bank = await step("ask the bank what it says to that password", () =>
      signInAnswer(customer.email, wrong),
    );
    fact("bank said", `${bank.status} ${bank.message}`);

    // The app, the same password typed in.
    await step("open the app and type the wrong password", async () => {
      await openWithRunKey(uniqueRunKey("mobile-wrong-password"));
      await login.signIn(customer.email, wrong);
    });

    // The bank's message on Sign in, and Sign in still showing.
    await step("Sign in shows the bank's message and stays", async () => {
      await expect(login.error).toHaveText(bank.message, {
        message: "the app shows the bank's own message for a wrong password",
      });
      await expect(login.page).toBeDisplayed({
        message: "the app stays on Sign in",
      });
      await expect(home.page).not.toBeExisting({
        message: "Home never opens with a wrong password",
      });
    });
  });
});
