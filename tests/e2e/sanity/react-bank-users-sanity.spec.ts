// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, signIn, DEMO } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { AdminUsersPage } from "../../../framework/pom/back-office/AdminUsersPage";

// The sanity test of the Bank users screen (/app/admin/users): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-users-smoke.spec.ts.

test("the Bank users screen's buttons, drop-downs and links work", async ({
  page,
  request,
}) => {
  expected(
    "the demo Admin: the search finds one customer; View profile and Change role open, react and close, and nothing is changed",
  );
  const adminUsersPage = new AdminUsersPage(page);

  // What has to exist before the screen is opened, made through the API.
  const customer = await signUpCustomer(request, "Listed Customer");
  await signIn(page.request, DEMO.admin);

  await adminUsersPage.goto();

  await test.step("the search finds one customer", async () => {
    await adminUsersPage.searchInput.fill(customer.email);
    await expect(adminUsersPage.allRows, "only that customer").toHaveCount(1);
    await expect(
      adminUsersPage.status(customer.id),
      "who is Active",
    ).toHaveText("Active");
  });

  await test.step("View profile opens, and Close closes it", async () => {
    await adminUsersPage.actionsButton(customer.id).click();
    await adminUsersPage.viewMenuItem(customer.id).click();
    await expect(
      adminUsersPage.bankUserAccounts,
      "the profile lists the accounts",
    ).toBeVisible();
    await adminUsersPage.bankUserCloseButton.click();
    await expect(
      adminUsersPage.bankUserDialog,
      "the profile closes",
    ).toHaveCount(0);
  });

  await test.step("Change role opens, its drop-down changes, Cancel closes it", async () => {
    await adminUsersPage.actionsButton(customer.id).click();
    await adminUsersPage.changeRoleMenuItem(customer.id).click();
    await adminUsersPage.roleSelect(customer.id).selectOption("support");
    await expect(
      adminUsersPage.roleSelect(customer.id),
      "Support is picked",
    ).toHaveValue("support");
    await expect(
      adminUsersPage.roleSaveButton,
      "Save is offered",
    ).toBeEnabled();
    await adminUsersPage.roleCancelButton.click();
    await expect(adminUsersPage.roleDialog, "the dialog closes").toHaveCount(0);
  });
});
