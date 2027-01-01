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
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { AuditLogPage } from "../../../framework/pom/back-office/AuditLogPage";

// The smoke test of the Audit log screen (/app/admin/audit): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-audit-sanity.spec.ts.

test("the Audit log screen renders with every part in its place", async ({
  page,
  baseURL,
  request,
}) => {
  expected(
    "the demo Admin: the heading 'Audit log', the menu, and 9 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const auditLogPage = new AuditLogPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(request, "Logged Customer");
  const [account] = (await moneyAccounts(request)).accounts;
  await addFunds(request, account.id, 1_000);
  await signIn(page.request, DEMO.admin);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await auditLogPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Audit log",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(auditLogPage.filtersForm, "the filters").toBeVisible();
    await expect(
      auditLogPage.actionSelect,
      "the action drop-down",
    ).toBeVisible();
    await expect(auditLogPage.doorSelect, "the door drop-down").toBeVisible();
    await expect(auditLogPage.actorInput, "who did it").toBeVisible();
    await expect(auditLogPage.applyButton, "Apply").toBeVisible();
    await expect(auditLogPage.csvLink, "the download").toBeVisible();
    await expect(auditLogPage.total, "how many lines").toBeVisible();
    await expect(auditLogPage.table, "the log").toBeVisible();
    await expect(auditLogPage.row.first(), "the latest line").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
