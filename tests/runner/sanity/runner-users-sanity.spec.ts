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
  INVITE,
  PASSWORD,
  ownRunner,
  signInOwner,
  type OwnRunner,
} from "../../../framework/runner/ownRunner";
// The runner's API.
import { RunnerApi } from "../../../framework/runner/RunnerApi";
// The steps these tests share with others.
import {
  expectSignedIn,
  otherBrowser,
  pressRefresh,
  signInAs,
} from "../../../framework/runner/steps";
// The page objects of the screens used here, shared with the other tests.
import { SignInPage } from "../../../framework/runner/pom/SignInPage";
import { UsersPage } from "../../../framework/runner/pom/UsersPage";

// The sanity test of the runner's Users (#/users): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is runner-users-smoke.spec.ts.

// A runner of the test's own, so nothing pressed here is seen by another test.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT });

test("the Users screen's buttons work", async ({ page, browser, baseURL }) => {
  expected(
    "the owner, and a new person: Refresh asks again; Promote and Demote change her role; Reset password gives her one that works; Delete asks again, Keep leaves her, and the second click removes her",
  );
  const usersPage = new UsersPage(page);

  // Her account, made in a browser of her own.
  const hers = await otherBrowser(browser, baseURL, SIGNED_OUT);
  const made = await new RunnerApi(hers.page.request).signUp({
    username: "dana",
    password: PASSWORD,
    inviteCode: INVITE,
  });
  expect(made.status(), "her account is made").toBe(201);

  await signInOwner(page.request);
  await usersPage.goto();
  await expect(usersPage.row("dana"), "she is listed").toHaveCount(1);

  await test.step("Refresh asks the runner again", async () => {
    await pressRefresh(page, usersPage.refreshButton, "/api/users");
  });

  await test.step("Promote, then Demote", async () => {
    await expect(usersPage.roleButton("dana")).toHaveText("Promote");
    await usersPage.roleButton("dana").click();
    await expect(usersPage.roleOf("dana"), "an administrator").toHaveText(
      "admin",
    );
    await expect(usersPage.roleButton("dana")).toHaveText("Demote");
    await usersPage.roleButton("dana").click();
    await expect(usersPage.roleOf("dana"), "a plain user again").toHaveText(
      "user",
    );
  });

  await test.step("Reset password gives her one that works", async () => {
    const password = `${PASSWORD}-new`;
    page.once("dialog", (dialog) => dialog.accept(password));
    await usersPage.passwordButton("dana").click();
    await expect(usersPage.status, "it says so").toContainText("dana");
    await new SignInPage(hers.page).goto();
    await signInAs(hers.page, "dana", password);
    await expectSignedIn(hers.page, "dana", "she signs in with it");
  });

  await test.step("Delete asks again; Keep leaves her", async () => {
    await usersPage.deleteButton("dana").click();
    await expect(usersPage.deleteButton("dana"), "it asks").toHaveText(
      "Confirm delete",
    );
    await usersPage.keepButton("dana").click();
    await expect(usersPage.deleteButton("dana"), "as it was").toHaveText(
      "Delete",
    );
    await expect(usersPage.row("dana"), "she is still there").toHaveCount(1);
  });

  await test.step("the second click removes her", async () => {
    await usersPage.deleteButton("dana").click();
    await usersPage.deleteButton("dana").click();
    await expect(usersPage.row("dana"), "gone").toHaveCount(0);
  });

  await hers.context.close();
});
