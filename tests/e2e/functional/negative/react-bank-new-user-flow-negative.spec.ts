// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The test password, a new email, and money the way the pages print it. None of
// them calls anything.
import { PASSWORD, uniqueEmail } from "../../../../framework/helpers/bank";
import { ProfilePage } from "../../../../framework/pom/you/ProfilePage";
import { SignUpPage } from "../../../../framework/pom/auth/SignUpPage";

// The refusals of react-bank-new-user-flow.spec.ts: one type of test per file.
// A new person at Sandbox Bank, from the first click to coming back another day,
// used only through the page (Asaf, 2026-12-20: "the create new user e2e
// workflow and other scenarios"). The same is tested in the bank's phone app
// (tests/mobile/functional/positive/new-user.spec.ts), on the test runner's website
// (tests/runner/functional/negative/runner-new-user-negative.spec.ts) and in its app
// (tests/mobile-runner/functional/negative/new-user-negative.spec.ts). Each field's own rules are in
// react-bank-accounts.spec.ts and react-bank-profile-form.spec.ts.

test.describe("A new customer (UI only)", { tag: "@ui-only" }, () => {
  // People get forms wrong: every mistake at once, then fixed one at a time on
  // the same form, until it goes through.
  test("gets every field wrong, fixes them one by one on the same form, and gets in", async ({
    page,
  }) => {
    expected(
      "a one-letter name, 'nora@', 'short1', another confirmation and no terms: five messages, still on Sign up; each fix takes its own message away; an email in capitals with spaces round it is taken as the plain one",
    );
    const profilePage = new ProfilePage(page);
    const signUpPage = new SignUpPage(page);
    const email = uniqueEmail("wrong-form");
    fact("email", email);
    const error = (field: string) => signUpPage.error(field);
    const fields = [
      { name: "fullName", wrong: "N", right: "Nora Careful" },
      { name: "email", wrong: "nora@", right: `  ${email.toUpperCase()} ` },
      { name: "password", wrong: "short1", right: PASSWORD },
      { name: "confirmPassword", wrong: "other", right: PASSWORD },
    ];

    await signUpPage.goto();
    await test.step("send it with every field wrong", async () => {
      for (const { name, wrong } of fields) {
        await signUpPage.field(name).fill(wrong);
      }
      await signUpPage.submitButton.click();
      for (const name of ["fullName", "email", "password", "acceptTerms"]) {
        await expect(error(name), `${name} has its message`).toBeVisible();
      }
      await expect(page, "nothing was sent").toHaveURL(/\/app\/signup$/);
    });
    for (const { name, right } of fields) {
      await test.step(`fix ${name}`, async () => {
        await signUpPage.field(name).fill(right);
        await expect(error(name), `${name}'s message is gone`).toBeHidden();
      });
    }
    await test.step("only the terms are left, then it goes through", async () => {
      await signUpPage.submitButton.click();
      await expect(
        error("acceptTerms"),
        "the terms are still missing",
      ).toBeVisible();
      await signUpPage.acceptTermsCheckbox.check();
      await signUpPage.submitButton.click();
      await expect(
        profilePage.email,
        "signed in, with the email in its plain form",
      ).toHaveText(email);
    });
  });
});
