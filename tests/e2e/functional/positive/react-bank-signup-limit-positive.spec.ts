// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The page object of the screen used here, shared with the other tests.
import { SignUpPage } from "../../../../framework/pom/auth/SignUpPage";

// The positive side of react-bank-signup-limit.spec.ts: one type of test per file.

// The sign-up limit on the Sign up page (md/plans/feedback-fixes-plan.md,
// Part 2; web/src/pages/SignUpPage.tsx). The page states the limit from the
// bank's own numbers (GET /api/bank/status), and past it the form says how long
// to wait. The suite's server has no limit, so the first and last tests give
// the page the answer a limited bank (like Render's) would send.

test("the Sign up page states the address limit in the bank's own numbers", async ({
  page,
}) => {
  expected("status says 10 at once, one every 60 s: the page says so in words");
  const signUpPage = new SignUpPage(page);

  // The status answer of a bank with Render's limit.
  await test.step("answer the page's status request as a limited bank", async () => {
    await page.route("**/api/bank/status", (route) =>
      route.fulfill({
        json: {
          database: "pglite",
          migrations: 16,
          limits: { signup: { burst: 10, everySeconds: 60 } },
        },
      }),
    );
  });

  await test.step("open the Sign up page", async () => {
    await signUpPage.goto();
  });

  await test.step("read the limit under the heading", async () => {
    await expect(
      signUpPage.limit,
      "the page states the limit in words, from the bank's numbers",
    ).toHaveText(
      "One address can open 10 accounts at once, then one more every minute.",
    );
  });
});

test("the Sign up page says nothing about a limit when the bank has none", async ({
  page,
}) => {
  expected("the suite's bank has no limit: no limit line on the page");
  const signUpPage = new SignUpPage(page);

  // Waiting starts before the page opens, so the answer can't be missed.
  await test.step("open the Sign up page and wait for the bank's status", async () => {
    const status = page.waitForResponse("**/api/bank/status");
    await signUpPage.goto();
    await status;
    await expect(signUpPage.form, "the sign-up form is shown").toBeVisible();
  });

  // The status answer is in; with no limit there is nothing to state.
  await test.step("look for a limit line", async () => {
    await expect(
      signUpPage.limit,
      "no limit line, because this bank has no limit",
    ).toHaveCount(0);
  });
});
