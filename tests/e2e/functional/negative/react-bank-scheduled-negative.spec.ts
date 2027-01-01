// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, payees, balances, accounts, sign in, sign up.
import { DEMO, signIn } from "../../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { BillPayPage } from "../../../../framework/pom/money/BillPayPage";
import { PracticePage } from "../../../../framework/pom/practice/PracticePage";
import { PracticeSwitch } from "../../../../framework/pom/shell/PracticeSwitch";
import { YourDate } from "../../../../framework/pom/shell/YourDate";

// The refusals of react-bank-scheduled.spec.ts: one type of test per file.

// Scheduled payments in the browser (phase A2): the form and list on the Bill
// pay page, and Your date in the top bar of every page (since 2026-11-20; it
// was a card on the Practice page), which moves the customer's own calendar
// so a payment due tomorrow can be watched happening.

test.describe("Scheduled payments (/app/bank/bills) and Your date (the top bar)", () => {
  // The demo customer sees the list with no form, and their date can't move.
  test("a demo customer sees the list but no form, and cannot move the clock", async ({
    page,
  }) => {
    expected(
      "Bill pay: today shown with no 'move it' hint, no schedule form; the top bar: the real date, no +1 day, a 'Demo accounts' note",
    );
    const billPayPage = new BillPayPage(page);
    const yourDate = new YourDate(page);
    await signIn(page.request, DEMO.customer);
    await billPayPage.goto();
    await expect(billPayPage.schedToday).toBeVisible();
    await expect(billPayPage.schedToday).not.toContainText("+1 day");
    await expect(billPayPage.schedCard).toHaveCount(0);
    await expect(yourDate.clockToday).toContainText("the real date");
    await expect(yourDate.clockAdvanceButton).toHaveCount(0);
    await expect(yourDate.clockNote).toContainText("Demo accounts");
  });

  // A signed-out visitor has no date of their own: none in the top bar, and
  // the guide says to log in for one.
  test("a visitor is told to log in for a clock of their own", async ({
    page,
  }) => {
    expected(
      "signed out: no Your date in the top bar; the guide's Your date card says 'Log in'",
    );
    const practicePage = new PracticePage(page);
    const practiceSwitch = new PracticeSwitch(page);
    const yourDate = new YourDate(page);
    await practicePage.goto();
    await expect(practicePage.dateNote).toContainText("Log in");
    await expect(practiceSwitch.switchButton).toBeVisible();
    await expect(yourDate.yourDate).toHaveCount(0);
    await expect(yourDate.clockAdvanceButton).toHaveCount(0);
  });
});
