// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A unique email.
import { uniqueEmail } from "../../../../framework/helpers/bank";
// The page object of the screen used here, shared with the other tests.
import { SignUpPage } from "../../../../framework/pom/auth/SignUpPage";

// The sign-up limit on the Sign up page (md/plans/feedback-fixes-plan.md,
// Part 2; web/src/pages/SignUpPage.tsx). The page states the limit from the
// bank's own numbers (GET /api/bank/status), and past it the form says how long
// to wait. The suite's server has no limit, so the first and last tests give
// the page the answer a limited bank (like Render's) would send.

test("past the address limit, the Sign up form says how long to wait", async ({
  page,
}) => {
  expected(
    "register answers 429 TOO_MANY_SIGNUPS: the form shows the bank's message with the wait",
  );
  const signUpPage = new SignUpPage(page);
  // What a limited bank answers past the limit.
  const refusal =
    "Too many new accounts from your address. Try again in 45 seconds.";
  fact("refusal", refusal);

  await test.step("answer the sign-up as a bank past its limit", async () => {
    await page.route("**/api/bank/register", (route) =>
      route.fulfill({
        status: 429,
        headers: { "Retry-After": "45" },
        json: {
          code: "TOO_MANY_SIGNUPS",
          message: refusal,
          retryAfterSeconds: 45,
        },
      }),
    );
  });

  await test.step("fill in the form and press Create account", async () => {
    await signUpPage.goto();
    await signUpPage.field("fullName").fill("Limit Tester");
    await signUpPage.field("email").fill(uniqueEmail("limit-page"));
    await signUpPage.field("password").fill("practice123");
    await signUpPage.field("confirmPassword").fill("practice123");
    await signUpPage.acceptTermsCheckbox.check();
    await signUpPage.submitButton.click();
  });

  await test.step("read what the form says", async () => {
    await expect(
      signUpPage.signupError,
      "the form shows the bank's refusal with how long to wait",
    ).toHaveText(refusal);
  });
});
