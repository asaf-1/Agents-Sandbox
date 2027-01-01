// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { PracticeProgressPage } from "../../../framework/pom/practice/PracticeProgressPage";

// The sanity test of the Your progress screen (/app/practice/progress): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-practice-progress-smoke.spec.ts.

test("the Your progress screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a visitor: a fault opens and shows its answer on request; a level folds and opens; On now and All change the list",
  );
  const practiceProgressPage = new PracticeProgressPage(page);

  await practiceProgressPage.goto();

  await test.step("a fault's line opens, and its answer shows on request", async () => {
    await practiceProgressPage.bugOpenButton("bankCryptoFloat").click();
    await expect(
      practiceProgressPage.bugDetails("bankCryptoFloat"),
      "the line opens",
    ).toBeVisible();
    await expect(
      practiceProgressPage.bugAnswer("bankCryptoFloat"),
      "the answer is hidden",
    ).toHaveCount(0);
    await practiceProgressPage.bugRevealButton("bankCryptoFloat").click();
    await expect(
      practiceProgressPage.bugAnswer("bankCryptoFloat"),
      "and shows when asked for",
    ).toBeVisible();
  });

  await test.step("a level folds and opens", async () => {
    await practiceProgressPage.bugGroupFoldButton("hard").click();
    await expect(
      practiceProgressPage.bugGroup("hard"),
      "Hard is folded away",
    ).toBeHidden();
    await practiceProgressPage.bugGroupFoldButton("hard").click();
    await expect(
      practiceProgressPage.bugGroup("hard"),
      "and back",
    ).toBeVisible();
  });

  await test.step("the list can show only what is on", async () => {
    await practiceProgressPage.showButton("on").click();
    await expect(
      practiceProgressPage.showButton("on"),
      "On now is chosen",
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      practiceProgressPage.showEmpty,
      "and nothing is on",
    ).toBeVisible();
    await practiceProgressPage.showButton("all").click();
    await expect(
      practiceProgressPage.bugGroup("easy"),
      "All brings the faults back",
    ).toBeVisible();
  });
});
