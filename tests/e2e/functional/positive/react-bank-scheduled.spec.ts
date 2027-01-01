// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, payees, balances, accounts, sign in, sign up.
import {
  addPayee,
  balanceOf,
  moneyAccounts,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
// The customer's clock, calendar arithmetic, and scheduling a bill.
import {
  addDays,
  businessDay,
  daysBetween,
  readClock,
  scheduleBill,
} from "../../../../framework/helpers/schedule";
// The page objects of the screens used here, shared with the other tests.
import { BillPayPage } from "../../../../framework/pom/money/BillPayPage";
import { YourDate } from "../../../../framework/pom/shell/YourDate";

// Scheduled payments in the browser (phase A2): the form and list on the Bill
// pay page, and Your date in the top bar of every page (since 2026-11-20; it
// was a card on the Practice page), which moves the customer's own calendar
// so a payment due tomorrow can be watched happening.

test.describe("Scheduled payments (/app/bank/bills) and Your date (the top bar)", () => {
  // Schedule a payment for tomorrow on Bill pay, move the date day by day
  // with +1 day in the top bar, see it paid, then go back to today.
  test("schedule a bill for tomorrow, move your clock, and watch it get paid", async ({
    page,
  }) => {
    expected(
      "the row shows City Power, Scheduled and tomorrow, no money moved; the clock reaches the run day; the row says Paid, 'Water' is in payments, Checking -4500; reset to the real date",
    );
    const billPayPage = new BillPayPage(page);
    const yourDate = new YourDate(page);
    // A new customer with a payee, and their today, tomorrow and run day.
    await signUpCustomer(page.request, "Schedule Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    await addPayee(page.request, "City Power", "ACC-100234");
    const { today } = await readClock(page.request);
    const tomorrow = addDays(today, 1);
    const runsOn = businessDay(tomorrow);
    fact("checking", checking.id);
    fact("today", today);
    fact("runsOn", runsOn);

    // Schedule $45 to City Power for tomorrow, memo "Water".
    await billPayPage.goto();
    await expect(billPayPage.schedToday).toContainText(today);
    await billPayPage.schedPayeeSelect.selectOption({
      label: "City Power · ACC-100234",
    });
    await billPayPage.schedAmountInput.fill("45.00");
    await billPayPage.schedDateInput.fill(tomorrow);
    await billPayPage.schedRepeatSelect.selectOption("once");
    await billPayPage.schedMemoInput.fill("Water");
    await billPayPage.schedAddButton.click();
    await expect(billPayPage.schedTable).toContainText("City Power");
    await expect(billPayPage.schedTable).toContainText("Scheduled");
    await expect(billPayPage.schedTable).toContainText(tomorrow);
    // Nothing paid yet.
    expect(await balanceOf(page.request, checking.id)).toBe(
      checking.balanceCents,
    );

    // Your date in the top bar: one day at a time, until the run day.
    await expect(yourDate.clockToday).toContainText(today);
    const steps = daysBetween(today, runsOn);
    for (let step = 1; step <= steps; step += 1) {
      await yourDate.clockAdvanceButton.click();
      await expect(yourDate.clockOffset).toContainText(`${step} day`);
    }
    await expect(yourDate.clockToday).toContainText(runsOn);

    // The same page catches up by itself: paid, and the money left.
    await expect(billPayPage.schedTable).toContainText("Paid");
    await expect(billPayPage.paymentsTable).toContainText("Water");
    expect(await balanceOf(page.request, checking.id)).toBe(
      checking.balanceCents - 4_500,
    );

    // And back to the real date; the back arrow goes once it is there.
    await yourDate.clockResetButton.click();
    await expect(yourDate.clockToday).toContainText("the real date");
    await expect(yourDate.clockResetButton).toHaveCount(0);
  });

  // A scheduled payment can be cancelled from its row.
  test("cancel a scheduled payment from its row", async ({ page }) => {
    expected(
      "the row reads Scheduled and Every month, then Cancelled with no cancel button",
    );
    const billPayPage = new BillPayPage(page);
    // A new customer with a monthly $30 payment due in three days.
    await signUpCustomer(page.request, "Schedule Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    const payee = await addPayee(page.request, "Telco Mobile", "415-555-0134");
    const { today } = await readClock(page.request);
    const created = await scheduleBill(page.request, {
      fromAccountId: checking.id,
      payeeId: payee.id,
      amountCents: 3_000,
      repeat: "monthly",
      firstDue: addDays(today, 3),
    });
    fact("scheduleId", created.id);

    // Cancel it from the Bill pay page.
    await billPayPage.goto();
    await expect(billPayPage.schedStatus(created.id)).toHaveText("Scheduled");
    await expect(billPayPage.schedTable).toContainText("Every month");
    await billPayPage.schedCancelButton(created.id).click();
    await expect(billPayPage.schedStatus(created.id)).toHaveText("Cancelled");
    await expect(billPayPage.schedCancelButton(created.id)).toHaveCount(0);
  });
});
