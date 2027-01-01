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
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// A run key of the test's own, so no two tests (or copies of one) share one.
import {
  signInBackOffice,
  uniqueRunKey,
} from "../../../../framework/helpers/bank";
/** A back-office user the API accepts, with a name of its own. */
import { validBackOfficeUser } from "../../../../framework/data/scenarioPayloads";
// The page object of the screen used here, shared with the other tests.
import { UsersPage } from "../../../../framework/pom/back-office/UsersPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// The positive side of react-users-delete.spec.ts: one type of test per file.

test.describe("Users: Delete", () => {
  // An Admin deletes a user they created, from the row's menu.
  test("a back-office Admin deletes a user they created from the row menu", async ({
    page,
  }) => {
    const runKey = uniqueRunKey("users-delete");
    expected(
      "the new user's menu has Delete; after Delete the row is gone and stays gone after a reload",
    );
    const bankApi = new BankApi(page.request);
    const usersPage = new UsersPage(page);
    await signInBackOffice(page.request, "alice@demo.local");
    // A user of the test's own, created as the Admin.
    const created = await bankApi.backOffice.createUser({
      data: validBackOfficeUser(),
    });
    expect(created.status(), "the user is created").toBe(201);
    const id: string = (await created.json()).user.id;
    fact("userId", id);

    await page.goto(`/app/users?runKey=${runKey}`);

    await test.step("Delete is offered and removes the row", async () => {
      await usersPage.actionsButton(id).click();
      await usersPage.deleteMenuItem(id).click();
      await expect(usersPage.row(id), "the row is gone").toBeHidden();
    });

    await test.step("the server deleted it too", async () => {
      await page.reload();
      await expect(usersPage.row("USR-001"), "the list loaded").toBeVisible();
      await expect(usersPage.row(id), "still gone after a reload").toHaveCount(
        0,
      );
    });
  });
});
