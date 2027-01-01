// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Arms a planted bug for one runKey.
import { armFlags } from "../../../../framework/helpers/flags";
// The bank helpers: people, money, the shop and its back office.
import {
  DEMO,
  buy,
  refundOrder,
  ownProduct,
  signIn,
  signUpCustomer,
  uniqueRunKey,
  usd,
} from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { AuditLogPage } from "../../../../framework/pom/back-office/AuditLogPage";
import { BooksPage } from "../../../../framework/pom/back-office/BooksPage";

// The refusals of react-bank-rules.spec.ts: one type of test per file.

// Bank rules in the browser ("a more real back end", phase 4): the Audit log
// and the Books pages, for an Admin only. No two tests share data: each test
// makes a product of its own (ownProduct) and touches only that one.

test.describe("Bank rules (browser)", () => {
  // The Books page lists an account a refund left out of balance.
  test("the Books page lists an account a refund left out of balance (bankRefundNoEntry)", async ({
    page,
    playwright,
    baseURL,
  }) => {
    expected(
      "with bankRefundNoEntry armed for the refund: Books says Out of balance and lists the customer's account, out by the order's total",
    );
    const booksPage = new BooksPage(page);
    const runKey = uniqueRunKey("books-browser");
    const admin = await playwright.request.newContext({ baseURL });
    await armFlags(admin, runKey, { bankRefundNoEntry: true });
    await signIn(admin, DEMO.admin);
    const product = await ownProduct(admin, { stock: 5 });
    const customer = await playwright.request.newContext({ baseURL });
    await signUpCustomer(customer, "Off Books Customer");
    const { order, account } = await buy(customer, product.id);
    expect((await refundOrder(admin, order.id, { runKey })).status()).toBe(200);
    fact("account", account.number);

    await signIn(page.request, DEMO.admin);
    await booksPage.goto();
    await expect(booksPage.verdict).toHaveText("Out of balance");
    const row = booksPage.row(account.number);
    await expect(row).toBeVisible();
    await expect(row).toContainText(usd(order.totalCents));
    await customer.dispose();
    await admin.dispose();
  });

  // Customers see neither page, nor a link to one.
  test("a customer has no Audit log or Books, and no links to them", async ({
    page,
  }) => {
    expected(
      "both pages show their no-access card; neither link is in the menu",
    );
    const appShell = new AppShell(page);
    const auditLogPage = new AuditLogPage(page);
    const booksPage = new BooksPage(page);
    await signUpCustomer(page.request, "Outsider Customer");
    await auditLogPage.goto();
    await expect(auditLogPage.forbidden).toBeVisible();
    await booksPage.goto();
    await expect(booksPage.forbidden).toBeVisible();
    await expect(appShell.auditLink).toHaveCount(0);
    await expect(appShell.booksLink).toHaveCount(0);
  });
});
