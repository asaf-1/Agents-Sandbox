// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// A status check that says what the server answered.
import { expectStatus } from "../../../framework/helpers/apiCheck";
// The bank helpers: what this screen needs before it is opened.
import {
  signUpCustomer,
  moneyAccounts,
  addFunds,
  addPayee,
} from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { InsightsPage } from "../../../framework/pom/money/InsightsPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// The smoke test of the Insights screen (/app/insights): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-insights-sanity.spec.ts.

test("the Insights screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Insights', the menu, and 9 parts of the screen visible; no error in the page, the console or the network",
  );
  const bankApi = new BankApi(page.request);
  const appShell = new AppShell(page);
  const insightsPage = new InsightsPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Insights Screen");
  const [checking] = (await moneyAccounts(page.request)).accounts;
  await addFunds(page.request, checking.id, 42_000);
  const payee = await addPayee(page.request);
  const paid = await bankApi.bills.payBill({
    data: { fromAccountId: checking.id, payeeId: payee.id, amountCents: 1_000 },
  });
  await expectStatus(paid, 201, "a bill is paid");

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await insightsPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Insights",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(insightsPage.account, "the account drop-down").toBeVisible();
    await expect(insightsPage.month, "the month").toBeVisible();
    await expect(insightsPage.how, "how it is counted").toBeVisible();
    await expect(insightsPage.cards, "the cards").toBeVisible();
    await expect(insightsPage.total, "what was spent").toBeVisible();
    await expect(insightsPage.moneyIn, "money in").toBeVisible();
    await expect(insightsPage.moneyOut, "money out").toBeVisible();
    await expect(insightsPage.net, "the difference").toBeVisible();
    await expect(insightsPage.typeRow("bills"), "the Bills line").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
