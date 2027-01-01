// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { PracticeProgressPage } from "../../../framework/pom/practice/PracticeProgressPage";

// The smoke test of the Your progress screen (/app/practice/progress): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-practice-progress-sanity.spec.ts.

test("the Your progress screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a visitor: the heading 'Your progress', the menu, and 9 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const practiceProgressPage = new PracticeProgressPage(page);

  // From here on, every error the browser sees is a problem;
  // a visitor's "who am I" answers 401, and that is right.
  const watched = watchBrowser(page, baseURL!, [
    { method: "GET", path: "/api/bank/me", status: 401 },
  ]);

  await test.step("open the screen: its heading and the menu", async () => {
    await practiceProgressPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Your progress",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(
      practiceProgressPage.state,
      "practice mode is off",
    ).toBeVisible();
    await expect(
      practiceProgressPage.progressHow,
      "how it works",
    ).toBeVisible();
    await expect(practiceProgressPage.card, "the progress card").toBeVisible();
    await expect(practiceProgressPage.tracker, "a dot per fault").toBeVisible();
    await expect(practiceProgressPage.show, "what to show").toBeVisible();
    await expect(
      practiceProgressPage.bugGroup("easy"),
      "the easy faults",
    ).toBeVisible();
    await expect(
      practiceProgressPage.bugGroup("medium"),
      "the medium faults",
    ).toBeVisible();
    await expect(
      practiceProgressPage.bugGroup("hard"),
      "the hard faults",
    ).toBeVisible();
    await expect(
      practiceProgressPage.allBugOpenButtons.first(),
      "the first fault",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
