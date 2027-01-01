// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: people, money, the shop and its back office.
import {
  DEMO,
  moneyAccounts,
  sendMoney,
  signIn,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
import { AuditLogPage } from "../../../../framework/pom/back-office/AuditLogPage";
// Bank rules in the browser ("a more real back end", phase 4): the Audit log
// and the Books pages, for an Admin only. No two tests share data: each test
// makes a product of its own (ownProduct) and touches only that one.

test.describe("Bank rules (browser)", () => {
  // An Admin finds one customer's transfer in the log.
  test("an Admin finds a customer's transfer in the Audit log", async ({
    page,
    playwright,
    baseURL,
  }) => {
    expected(
      "filtered to the customer: 1 line, money.transfer through REST; filtered to GraphQL: nothing; the CSV link carries the filter",
    );
    const auditLogPage = new AuditLogPage(page);
    const customer = await playwright.request.newContext({ baseURL });
    const me = await signUpCustomer(customer, "Logged Customer");
    const [checking, savings] = (await moneyAccounts(customer)).accounts;
    const sent = await sendMoney(customer, {
      fromAccountId: checking.id,
      toAccountNumber: savings.number,
      amountCents: 2_222,
    });
    expect(sent.status()).toBe(201);

    await signIn(page.request, DEMO.admin);
    await auditLogPage.goto();
    await auditLogPage.actorInput.fill(me.email);
    await auditLogPage.applyButton.click();
    await expect(auditLogPage.total).toHaveText("1 line");
    await expect(auditLogPage.rowAction).toHaveText("money.transfer");
    await expect(auditLogPage.rowDoor).toContainText("REST");
    await expect(auditLogPage.csvLink).toHaveAttribute(
      "href",
      new RegExp(`actor=${encodeURIComponent(me.email)}`),
    );

    // Through GraphQL: nothing for this customer.
    await auditLogPage.doorSelect.selectOption("graphql");
    await expect(auditLogPage.empty).toBeVisible();
    await customer.dispose();
  });
});
