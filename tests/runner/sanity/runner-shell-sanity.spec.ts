// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test as base,
} from "../../../framework/fixtures/resultBlock";
// A signed-out start.
import { SIGNED_OUT } from "../../../framework/helpers/runner";
// A runner of the test's own, and its owner.
import {
  OWNER,
  ownRunner,
  signInOwner,
  type OwnRunner,
} from "../../../framework/runner/ownRunner";
// The steps these tests share with others.
import { startRunByApi } from "../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import {
  RunnerShell,
  TABS,
} from "../../../framework/runner/pom/shell/RunnerShell";
import { RunViewPage } from "../../../framework/runner/pom/RunViewPage";
import { SignInPage } from "../../../framework/runner/pom/SignInPage";

// The sanity test of what is around every screen of the runner: the tabs, by
// mouse and by keyboard, the theme switch, the Running now line, and Sign out.

// A runner of the test's own, so nothing pressed here is seen by another test,
// and a run that takes minutes, so it is still going when it is opened.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT, stepMs: "60000" });

test("the header, the tabs and the Running now line work", async ({ page }) => {
  expected(
    "the owner: each of the 6 tabs opens its screen; the arrow keys, Home and End move between them; the theme switch changes the page; Open on the Running now line opens that run; Sign out leaves",
  );
  const shell = new RunnerShell(page);
  const runViewPage = new RunViewPage(page);
  const signInPage = new SignInPage(page);

  await signInOwner(page.request);
  const id = await startRunByApi(page.request, "group-smoke", "sanity: shell");
  await shell.goto("#/reports");

  await test.step("Open on the Running now line opens the run", async () => {
    await shell.liveRunOpen(id).click();
    await expect(runViewPage.root, "the run's page").toBeVisible();
    await expect(shell.liveRuns, "no line on a run's page").toBeHidden();
  });

  await test.step("each tab opens its screen", async () => {
    for (const tab of TABS) {
      await shell.tab(tab).click();
      await expect(shell.panel(tab), `${tab} opens`).toBeVisible();
      await expect(shell.tab(tab), `${tab} is marked`).toHaveAttribute(
        "aria-selected",
        "true",
      );
    }
  });

  await test.step("the keyboard moves between the tabs", async () => {
    await shell.tab("users").press("ArrowRight");
    await expect(shell.tab("dashboard"), "round to the first").toBeFocused();
    await shell.tab("dashboard").press("End");
    await expect(shell.tab("users"), "End: the last").toBeFocused();
    await shell.tab("users").press("ArrowLeft");
    await expect(shell.tab("triage"), "one to the left").toBeFocused();
    await shell.tab("triage").press("Home");
    await expect(shell.tab("dashboard"), "Home: the first").toBeFocused();
    await shell.tab("dashboard").press("Enter");
    await expect(shell.panel("dashboard"), "Enter opens it").toBeVisible();
  });

  await test.step("the theme switch changes the page", async () => {
    await shell.themeButton.click();
    await expect(shell.themeLabel, "the button says it").toHaveText("light");
    await expect(shell.html, "the page is light").toHaveAttribute(
      "data-theme",
      "light",
    );
  });

  await test.step("Sign out leaves", async () => {
    await expect(shell.username, "the owner").toHaveText(OWNER);
    await shell.signOutButton.click();
    await expect(signInPage.root, "the sign-in card").toBeVisible();
    await expect(signInPage.note, "it says so").toHaveText("Signed out.");
  });
});
