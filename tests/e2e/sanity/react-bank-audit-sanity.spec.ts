// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import {
  signUpCustomer,
  moneyAccounts,
  signIn,
  DEMO,
  addFunds,
} from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { AuditLogPage } from "../../../framework/pom/back-office/AuditLogPage";

// The sanity test of the Audit log screen (/app/admin/audit): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-audit-smoke.spec.ts.

test("the Audit log screen's buttons, drop-downs and links work", async ({
  page,
  request,
}) => {
  expected(
    "the demo Admin: the email, both drop-downs and Apply narrow the log to one customer's one line",
  );
  const auditLogPage = new AuditLogPage(page);

  // What has to exist before the screen is opened, made through the API.
  const customer = await signUpCustomer(request, "Logged Customer");
  const [account] = (await moneyAccounts(request)).accounts;
  await addFunds(request, account.id, 1_000);
  await signIn(page.request, DEMO.admin);

  await auditLogPage.goto();

  await test.step("one customer's lines", async () => {
    await auditLogPage.actorInput.fill(customer.email);
    await auditLogPage.applyButton.click();
    await expect(auditLogPage.total, "one thing was done").toHaveText("1 line");
    await expect(auditLogPage.rowAction, "and which").toHaveText(
      "money.add_funds",
    );
  });

  await test.step("the drop-downs narrow them", async () => {
    await auditLogPage.doorSelect.selectOption("graphql");
    await expect(auditLogPage.doorSelect, "GraphQL is picked").toHaveValue(
      "graphql",
    );
    await auditLogPage.applyButton.click();
    await expect(
      auditLogPage.empty,
      "nothing came through GraphQL",
    ).toBeVisible();
    await auditLogPage.doorSelect.selectOption("rest");
    await auditLogPage.actionSelect.selectOption("money.add_funds");
    await expect(auditLogPage.actionSelect, "the action is picked").toHaveValue(
      "money.add_funds",
    );
    await auditLogPage.applyButton.click();
    await expect(auditLogPage.total, "the line is back").toHaveText("1 line");
  });
});
