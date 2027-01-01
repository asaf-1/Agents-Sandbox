// Smoke for Home and the screens behind it, in the bank's phone app: Home, an
// account and Notifications each open with every part in its place.
//
// Nothing is pressed but what opens the next screen: what the buttons do is in
// tests/mobile/sanity/home-sanity.spec.ts.

// The run key; scrolling; signing in; the bank's side; looking at a whole screen;
// the result block; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import { scrollTo } from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import {
  accountsOf,
  historyOf,
  notificationsOf,
  sendMoney,
  signUpCustomer,
} from "../../../framework/mobile/bankApi";
import { backTo, seeWhole } from "../../../framework/mobile/look";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { AccountPage } from "../../../framework/mobile/pom/money/AccountPage";
import { HomePage } from "../../../framework/mobile/pom/home/HomePage";
import { NotificationsPage } from "../../../framework/mobile/pom/you/NotificationsPage";

// The screens, found by their testIDs.
const home = new HomePage();
const account = new AccountPage();
const notifications = new NotificationsPage();

describe("Smoke: Home in the phone app", () => {
  it("Home, an account and Notifications show every part", async () => {
    expected(
      "Home: the greeting, the bell with its count, the total, both accounts and the latest line; an account: its number, balance, lines and count; Notifications: one with its dot, and Mark all as read",
    );
    // A customer somebody has just paid, so the bell has something to say.
    const customer = await step(
      "sign up a customer, and pay them",
      async () => {
        const payer = await signUpCustomer("Smoke Payer");
        const paid = await signUpCustomer();
        await sendMoney(payer, {
          fromAccountId: (await accountsOf(payer)).accounts[0].id,
          toAccountNumber: (await accountsOf(paid)).accounts[0].number,
          amountCents: 500,
        });
        return paid;
      },
    );
    const [checking, savings] = (await accountsOf(customer)).accounts;
    const [latest] = await historyOf(customer, checking.id);
    const [note] = await notificationsOf(customer);

    await signInOnPhone(customer, uniqueRunKey("mobile-smoke-home"));
    await seeWhole("Home", home, home.problem, [
      ["the greeting", home.greeting],
      ["the bell", home.notifications],
      ["the bell's count", home.unread],
      ["the total", home.total],
      ["Checking", home.account(checking.id)],
      ["Checking's balance", home.balance(checking.id)],
      ["Savings", home.account(savings.id)],
      ["Savings' balance", home.balance(savings.id)],
      ["the latest line", home.activityRow(latest.id)],
    ]);

    await (await scrollTo(home.account(checking.id), "up")).click();
    await seeWhole("The account", account, account.problem, [
      ["its number", account.number],
      ["its balance", account.balance],
      ["its latest line", account.row(latest.id)],
      ["that line's amount", account.amount(latest.id)],
      ["how many lines there are", account.count],
    ]);
    await backTo("Home", home);

    await home.notifications.click();
    await seeWhole("Notifications", notifications, notifications.problem, [
      ["the payment", notifications.row(note.id)],
      ["its dot", notifications.unreadDot(note.id)],
      ["Mark all as read", notifications.markAll],
    ]);
  });
});
