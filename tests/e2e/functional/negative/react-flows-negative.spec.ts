// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
import { UsersPage } from "../../../../framework/pom/back-office/UsersPage";

// The refusals of react-flows.spec.ts: one type of test per file.

test.describe("React Users page (Radix dialog + RHF/Zod)", () => {
  // The Users page lists users, and its create form refuses an empty name
  // before sending anything.
  test("lists users and validates the create form before submit", async ({
    page,
  }) => {
    expected(
      "users table visible; an empty submit shows 'Name must be at least 2 characters.'; Cancel closes the dialog",
    );
    const usersPage = new UsersPage(page);
    await page.goto("/app/users");

    await expect(usersPage.table).toBeVisible();

    // Open the Radix dialog (rendered in a portal).
    await usersPage.createOpenButton.click();
    await expect(usersPage.createDialog).toBeVisible();

    // Submit empty -> Zod validation blocks the request and shows the error.
    await usersPage.createSubmitButton.click();
    await expect(usersPage.createNameError).toHaveText(
      "Name must be at least 2 characters.",
    );

    // Cancel closes the dialog without mutating shared server state.
    await usersPage.createCancelButton.click();
    await expect(usersPage.createDialog).toBeHidden();
  });
});
