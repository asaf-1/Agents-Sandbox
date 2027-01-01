// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { LoansPage } from "../../../framework/pom/money/LoansPage";

// The smoke test of the Loans screen (/app/bank/loans): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-loans-sanity.spec.ts.

test("the Loans screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Loans', the menu, and 12 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const loansPage = new LoansPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Loans Screen");

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await loansPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText("Loans");
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(loansPage.form, "the form").toBeVisible();
    await expect(loansPage.amountInput, "the amount").toBeVisible();
    await expect(loansPage.termSelect, "the term").toBeVisible();
    await expect(loansPage.accountSelect, "where it is paid").toBeVisible();
    await expect(loansPage.purposeInput, "what it is for").toBeVisible();
    await expect(loansPage.submitButton, "Ask for this loan").toBeVisible();
    await expect(loansPage.quote, "what it would cost").toBeVisible();
    await expect(loansPage.quoteMonthly, "the monthly payment").toBeVisible();
    await expect(loansPage.quoteApr, "the rate").toBeVisible();
    await expect(loansPage.quoteTotal, "the total").toBeVisible();
    await expect(
      loansPage.quoteToggleScheduleButton,
      "the schedule button",
    ).toBeVisible();
    await expect(loansPage.empty, "no loans yet").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
