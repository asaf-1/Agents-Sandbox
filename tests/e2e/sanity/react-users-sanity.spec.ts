// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The page objects of the screens used here, shared with the other tests.
import { UsersPage } from "../../../framework/pom/back-office/UsersPage";

// The sanity test of the Users screen (/app/users): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-users-smoke.spec.ts.

test("the Users screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a visitor: the search, New user with its drop-down and Cancel, and a user's menu, details and Close each do their part",
  );
  const usersPage = new UsersPage(page);

  await usersPage.goto();

  await test.step("the search narrows the list", async () => {
    await usersPage.search.fill("Alice Northwind");
    await expect(usersPage.row("USR-001"), "Alice is found").toBeVisible();
    await expect(usersPage.row("USR-002"), "the next user is not").toHaveCount(
      0,
    );
    await usersPage.search.fill("");
    await expect(
      usersPage.row("USR-002"),
      "cleared, everyone is back",
    ).toBeVisible();
  });

  await test.step("New user opens, its drop-down changes, Cancel closes it", async () => {
    await usersPage.createOpenButton.click();
    await expect(usersPage.createDialog, "the dialog opens").toBeVisible();
    await usersPage.createRoleSelect.selectOption("Editor");
    await expect(usersPage.createRoleSelect, "Editor is picked").toHaveValue(
      "Editor",
    );
    await usersPage.createCancelButton.click();
    await expect(usersPage.createDialog, "the dialog closes").toHaveCount(0);
  });

  await test.step("a user's menu opens the details, and Close closes them", async () => {
    await usersPage.actionsButton("USR-001").click();
    await usersPage.viewMenuItem("USR-001").click();
    await expect(
      usersPage.detailsName,
      "the details are Alice's",
    ).toContainText("Alice Northwind");
    await usersPage.detailsCloseButton.click();
    await expect(usersPage.detailsDialog, "the details close").toHaveCount(0);
  });
});
