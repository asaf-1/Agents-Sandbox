// A new person who gets the sign-up form wrong in every way, in the bank's phone
// app: the bank's own reason shows each time, and the same form lets them in once
// it is right. The same on the website:
// tests/e2e/functional/negative/react-bank-new-user-flow-negative.spec.ts.

// A unique email, the test password and run key; scrolling; the bank's own
// answers; the result block; the shared steps; the screens.
import {
  PASSWORD,
  uniqueEmail,
  uniqueRunKey,
} from "../../../../framework/helpers/testData";
import { scrollTo } from "../../../../framework/mobile/android";
import {
  signUpCustomer,
  signUpRefusal,
} from "../../../../framework/mobile/bankApi";
import { expected, step } from "../../../../framework/mobile/resultBlock";
import { openCreateAccount } from "../../../../framework/mobile/steps";
import { HomePage } from "../../../../framework/mobile/pom/home/HomePage";
import { SignUpPage } from "../../../../framework/mobile/pom/auth/SignUpPage";

// The screens, found by their testIDs.
const signUp = new SignUpPage();
const home = new HomePage();

describe("A new customer's mistakes in the bank's phone app", () => {
  it("gets the form wrong in every way, sees the bank's reason each time, and then gets in", async () => {
    expected(
      "a short password, a wrong email, an email somebody has, and no terms: each shows the bank's own reason and stays on the form; everything right opens Home",
    );
    // Somebody who already has an account.
    const somebody = await signUpCustomer("Somebody Else");
    const email = uniqueEmail("mobile-wrong-form");
    const right = { fullName: "Phone Careful", email, password: PASSWORD };
    await openCreateAccount(uniqueRunKey("mobile-wrong-form"));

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
      await (await scrollTo(signUp.name, "up")).setValue(form.fullName);
      await signUp.email.setValue(form.email);
      await signUp.password.setValue(form.password);
      const accept = await scrollTo(signUp.accept);
      if (terms !== accepted) await accept.click();
      accepted = terms;
      await (await scrollTo(signUp.submit)).click();
    };
    for (const { what, form, terms = true } of tries) {
      await step(`${what}: the bank's reason shows`, async () => {
        const reason = await signUpRefusal({ ...form, acceptTerms: terms });
        await send(form, terms);
        await expect(await scrollTo(signUp.error)).toHaveText(reason, {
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
