// Delete on /app/users (added 2026-11-20, when the RBAC demo moved from the
// original demo site to the bank): a back-office Admin sees it in a row's ⋯
// menu and can delete a user they created; a seeded user is refused with the
// server's reason; an Editor and a guest never see it. The server makes the
// same check itself (the RBAC scenario proves that, and the planted rbacBug).
// Each test deletes only a user it created, so the shared list stays as it
// was for everyone else.

/** Playwright's test tools, with the [RESULT] block printed after every test. */
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A run key of the test's own, so no two tests (or copies of one) share one.
import {
  signInBackOffice,
  uniqueRunKey,
} from "../../../../framework/helpers/bank";
// The page object of the screen used here, shared with the other tests.
import { UsersPage } from "../../../../framework/pom/back-office/UsersPage";

test.describe("Users: Delete", () => {
  // A seeded user can't be deleted; the page shows why.
  test("deleting a seeded user is refused with the server's reason", async ({
    page,
  }) => {
    const runKey = uniqueRunKey("users-delete-seeded");
    expected(
      "Delete on Bob Harbor shows 'Seeded users cannot be deleted.' and his row stays",
    );
    const usersPage = new UsersPage(page);
    await signInBackOffice(page.request, "alice@demo.local");
    await page.goto(`/app/users?runKey=${runKey}`);
    await usersPage.actionsButton("USR-002").click();
    await usersPage.deleteMenuItem("USR-002").click();
    await expect(usersPage.deleteError, "the server's reason").toHaveText(
      "Seeded users cannot be deleted.",
    );
    await expect(usersPage.row("USR-002"), "Bob stays").toBeVisible();
  });

  // An Editor, and a guest, see View and Edit only.
  test("an Editor and a guest are not offered Delete", async ({ page }) => {
    const runKey1 = uniqueRunKey("users-delete-guest");
    const runKey2 = uniqueRunKey("users-delete-editor");
    expected(
      "a guest's menu: View and Edit, no Delete; signed in as the Editor bob@demo.local: the same",
    );
    const usersPage = new UsersPage(page);

    await test.step("a guest", async () => {
      await page.goto(`/app/users?runKey=${runKey1}`);
      await usersPage.actionsButton("USR-001").click();
      await expect(usersPage.viewMenuItem("USR-001"), "View").toBeVisible();
      await expect(
        usersPage.deleteMenuItem("USR-001"),
        "no Delete",
      ).toHaveCount(0);
      await page.keyboard.press("Escape");
    });

    await test.step("the Editor", async () => {
      await signInBackOffice(page.request, "bob@demo.local");
      await page.goto(`/app/users?runKey=${runKey2}`);
      await usersPage.actionsButton("USR-001").click();
      await expect(usersPage.editMenuItem("USR-001"), "Edit").toBeVisible();
      await expect(
        usersPage.deleteMenuItem("USR-001"),
        "no Delete",
      ).toHaveCount(0);
    });
  });
});
