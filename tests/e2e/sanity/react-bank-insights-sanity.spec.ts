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
  usd,
} from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { BillPayPage } from "../../../framework/pom/money/BillPayPage";
import { InsightsPage } from "../../../framework/pom/money/InsightsPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../framework/api/BankApi";

// The sanity test of the Insights screen (/app/insights): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-insights-smoke.spec.ts.

test("the Insights screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: the drop-down counts all accounts, then Savings, then Checking; Bills opens Bill pay",
  );
  const bankApi = new BankApi(page.request);
  const billPayPage = new BillPayPage(page);
  const insightsPage = new InsightsPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Insights Screen");
  const [checking, savings] = (await moneyAccounts(page.request)).accounts;
  await addFunds(page.request, checking.id, 42_000);
  const payee = await addPayee(page.request);
  const paid = await bankApi.bills.payBill({
    data: { fromAccountId: checking.id, payeeId: payee.id, amountCents: 1_000 },
  });
  await expectStatus(paid, 201, "a bill is paid");

  await insightsPage.goto();

  await test.step("the drop-down counts one account at a time", async () => {
    await insightsPage.waitForNumbers();
    await expect(
      insightsPage.moneyIn,
      "all accounts: the money added",
    ).toHaveText(usd(42_000));
    await insightsPage.pickAccount(savings.id);
    await expect(insightsPage.moneyIn, "Savings alone: nothing").toHaveText(
      usd(0),
    );
    await insightsPage.pickAccount(checking.id);
    await expect(
      insightsPage.moneyIn,
      "Checking alone: the money added",
    ).toHaveText(usd(42_000));
  });

  await test.step("a kind of spending opens its screen", async () => {
    await insightsPage.typeLink("bills").click();
    await expect(billPayPage.root, "Bills opens Bill pay").toBeVisible();
  });
});
