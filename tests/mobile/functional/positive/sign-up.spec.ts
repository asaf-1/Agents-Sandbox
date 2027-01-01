// Creating an account on the phone (Part 5 of md/plans/mobile-app-plan.md): a
// new person fills Create an account by typing, lands on Home signed in, and
// the bank really has the account (it signs in with the same password).

// A unique email, the test password and run key; the app; the bank's answer
// to a sign-in; the result block; the screens.
import {
  PASSWORD,
  uniqueEmail,
  uniqueRunKey,
} from "../../../../framework/helpers/testData";
import { openWithRunKey } from "../../../../framework/mobile/app";
import { signInAnswer } from "../../../../framework/mobile/bankApi";
import { expected, fact, step } from "../../../../framework/mobile/resultBlock";
import { HomePage } from "../../../../framework/mobile/pom/home/HomePage";
import { LoginPage } from "../../../../framework/mobile/pom/auth/LoginPage";
import { SignUpPage } from "../../../../framework/mobile/pom/auth/SignUpPage";

// The screens, found by their testIDs.
const login = new LoginPage();
const signUp = new SignUpPage();
const home = new HomePage();

describe("Creating an account on the phone app", () => {
  it("a new person creates an account by typing and lands on Home, and the bank has it", async () => {
    expected(
      "Create an account signs the new person in, Home greets them by first name, and the bank accepts their email and password",
    );

    // Someone new: an email nobody has, and the test's own run key.
    const email = uniqueEmail("mobile-signup");
    const fullName = "Phone Newcomer";
    fact("email", email);
    await step("open the app with the test's run key", () =>
      openWithRunKey(uniqueRunKey("mobile-sign-up")),
    );

    // From Sign in to Create an account, then the form.
    await step("go to Create an account and fill it in", async () => {
      await login.signUpLink.click();
      await expect(signUp.page).toBeDisplayed({
        message: "the link on Sign in opens Create an account",
      });
      await signUp.signUp(fullName, email, PASSWORD);
    });

    // Home, signed in as the new person.
    await step("Home greets the new person", async () => {
      await expect(home.greeting).toHaveText("Hi, Phone", {
        message: "the new account is signed in and Home greets it",
      });
    });

    // The bank has the account: the same email and password sign in.
    await step("the bank signs the new account in", async () => {
      const answer = await signInAnswer(email, PASSWORD);
      expect(answer.status).toBe(200);
    });
  });
});
