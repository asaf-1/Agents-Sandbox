// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The suite's two accounts.
import { ADMIN, USER } from "../../../framework/helpers/runner";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { RunnerShell } from "../../../framework/runner/pom/shell/RunnerShell";
import { UsersPage } from "../../../framework/runner/pom/UsersPage";

// The smoke test of the runner's Users screen (#/users): it renders, every part
// is in its place, and nothing goes wrong on the way. Nothing is pressed here; that
// is runner-users-sanity.spec.ts.

test("the Users screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "an administrator: the heading, the tabs, the sign-up policy, and the two accounts of the suite with their roles and buttons; no error in the page, the console or the network",
  );
  const shell = new RunnerShell(page);
  const usersPage = new UsersPage(page);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the tabs", async () => {
    await usersPage.goto();
    await expect(usersPage.heading, "the heading names it").toHaveText("Users");
    await expect(shell.tabs, "the tabs are there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(shell.repo, "the header says where runs go").toHaveText(
      "asaf-1/Agents-Sandbox",
    );
    await expect(usersPage.count, "how many accounts").toHaveText(
      /^\d+ accounts$/,
    );
    await expect(usersPage.policy, "the sign-up policy").toBeVisible();
    await expect(usersPage.signUpMode, "how accounts are made").toHaveText(
      "open",
    );
    await expect(usersPage.inviteCode, "no invite code here").toHaveText(
      "not set",
    );
    await expect(usersPage.table, "the accounts").toBeVisible();
    await expect(
      usersPage.roleOf(ADMIN.username),
      "the administrator",
    ).toHaveText("admin");
    await expect(usersPage.roleOf(USER.username), "the plain user").toHaveText(
      "user",
    );
    await expect(usersPage.roleButton(USER.username), "Promote").toBeEnabled();
    await expect(
      usersPage.passwordButton(USER.username),
      "Reset password",
    ).toBeEnabled();
    await expect(usersPage.deleteButton(USER.username), "Delete").toBeEnabled();
    await expect(
      usersPage.deleteButton(ADMIN.username),
      "never your own account",
    ).toBeDisabled();
    await expect(usersPage.refreshButton, "Refresh").toBeEnabled();
    await expect(usersPage.error, "no problem shown").toBeEmpty();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
