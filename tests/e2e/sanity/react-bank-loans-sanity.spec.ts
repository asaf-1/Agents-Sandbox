// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, moneyAccounts } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { LoansPage } from "../../../framework/pom/money/LoansPage";

// The sanity test of the Loans screen (/app/bank/loans): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-loans-smoke.spec.ts.

test("the Loans screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: both drop-downs change and the quote follows; the schedule opens and closes; the loan is sent and its schedule dialog works",
  );
  const loansPage = new LoansPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Loans Screen");
  const [, savings] = (await moneyAccounts(page.request)).accounts;

  await loansPage.goto();

  await test.step("the drop-downs change, and the quote follows", async () => {
    const before = await loansPage.quoteMonthly.innerText();
    await loansPage.termSelect.selectOption("60");
    await expect(loansPage.termSelect, "60 months is picked").toHaveValue("60");
    await expect(
      loansPage.quoteMonthly,
      "the monthly payment changes",
    ).not.toHaveText(before);
    await loansPage.accountSelect.selectOption(savings.id);
    await expect(loansPage.accountSelect, "Savings is picked").toHaveValue(
      savings.id,
    );
  });

  await test.step("the schedule opens and closes", async () => {
    await loansPage.quoteToggleScheduleButton.click();
    await expect(loansPage.quoteSchedule, "the schedule shows").toBeVisible();
    await loansPage.quoteToggleScheduleButton.click();
    await expect(loansPage.quoteSchedule, "and hides again").toHaveCount(0);
  });

  await test.step("the loan is asked for, and its own schedule opens", async () => {
    await loansPage.submitButton.click();
    await expect(loansPage.sent, "the page says it was sent").toBeVisible();
    await expect(loansPage.allRows, "one loan is listed").toHaveCount(1);
    await loansPage.allScheduleButtons.first().click();
    await expect(loansPage.scheduleDialog, "its schedule opens").toBeVisible();
    await loansPage.scheduleCloseButton.click();
    await expect(loansPage.scheduleDialog, "and closes").toHaveCount(0);
  });
});
