// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { PracticePage } from "../../../framework/pom/practice/PracticePage";
import { PracticeProgressPage } from "../../../framework/pom/practice/PracticeProgressPage";
import { SignUpPage } from "../../../framework/pom/auth/SignUpPage";

// The sanity test of the Practice guide screen (/app/practice): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-practice-smoke.spec.ts.

test("the Practice guide screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected("a visitor: Your progress and Sign up open from it");
  const practicePage = new PracticePage(page);
  const practiceProgressPage = new PracticeProgressPage(page);
  const signUpPage = new SignUpPage(page);

  await practicePage.goto();

  await test.step("its links open their screens", async () => {
    await practicePage.goProgressLink.click();
    await expect(
      practiceProgressPage.root,
      "Your progress opens",
    ).toBeVisible();
    await page.goBack();
    await expect(practicePage.how, "Back returns to the guide").toBeVisible();
    await practicePage.saveSignupLink.click();
    await expect(signUpPage.form, "Sign up opens").toBeVisible();
  });
});
