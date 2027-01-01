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
  requestLoan,
} from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { LoanRequestsPage } from "../../../framework/pom/back-office/LoanRequestsPage";

// The smoke test of the Loan requests screen (/app/admin/loans): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-loan-requests-sanity.spec.ts.

test("the Loan requests screen renders with every part in its place", async ({
  page,
  baseURL,
  request,
}) => {
  expected(
    "the demo Admin: the heading 'Loan requests', the menu, and 9 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const loanRequestsPage = new LoanRequestsPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(request, "Waiting Borrower");
  const [account] = (await moneyAccounts(request)).accounts;
  const loan = await requestLoan(request, account.id);
  await signIn(page.request, DEMO.admin);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await loanRequestsPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Loan requests",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(loanRequestsPage.filter, "the filter").toBeVisible();
    await expect(
      loanRequestsPage.filterButton("pending"),
      "Waiting",
    ).toBeVisible();
    await expect(loanRequestsPage.filterButton("all"), "All").toBeVisible();
    await expect(
      loanRequestsPage.filterButton("approved"),
      "Approved",
    ).toBeVisible();
    await expect(
      loanRequestsPage.filterButton("rejected"),
      "Rejected",
    ).toBeVisible();
    await expect(loanRequestsPage.table, "the loans").toBeVisible();
    await expect(
      loanRequestsPage.row(loan.id),
      "the new request",
    ).toBeVisible();
    await expect(loanRequestsPage.status(loan.id), "its status").toBeVisible();
    await expect(
      loanRequestsPage.actionsButton(loan.id),
      "its menu",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
