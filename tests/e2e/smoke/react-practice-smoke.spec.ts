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
import { PracticePage } from "../../../framework/pom/practice/PracticePage";
import { PracticeSwitch } from "../../../framework/pom/shell/PracticeSwitch";

// The smoke test of the Practice guide screen (/app/practice): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-practice-sanity.spec.ts.

test("the Practice guide screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a visitor: the heading 'Practice guide', the menu, and 7 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const practicePage = new PracticePage(page);
  const practiceSwitch = new PracticeSwitch(page);

  // From here on, every error the browser sees is a problem;
  // a visitor's "who am I" answers 401, and that is right.
  const watched = watchBrowser(page, baseURL!, [
    { method: "GET", path: "/api/bank/me", status: 401 },
  ]);

  await test.step("open the screen: its heading and the menu", async () => {
    await practicePage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Practice guide",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(practicePage.how, "how it works").toBeVisible();
    await expect(practicePage.levels, "the levels").toBeVisible();
    await expect(practicePage.goProgressLink, "Your progress").toBeVisible();
    await expect(practicePage.saveNote, "who keeps progress").toBeVisible();
    await expect(
      practicePage.saveSignupLink,
      "the link to Sign up",
    ).toBeVisible();
    await expect(
      practicePage.ownAccountNote,
      "the note on your own account",
    ).toBeVisible();
    await expect(
      practiceSwitch.switchButton,
      "the switch on the top bar",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
