// Sanity for the tabs, Home and the screens behind it, in the bank's phone app.
//
// Every button, switch, choice and link is pressed, and each does what it says. A
// refusal is never here: those are in tests/mobile/functional/negative.

// The run key; scrolling; signing in; the bank's side; looking at a screen; the
// result block; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import { scrollTo } from "../../../framework/mobile/android";
import { signInOnPhone } from "../../../framework/mobile/app";
import {
  accountsOf,
  deposit,
  historyOf,
  notificationsOf,
  sendMoney,
  signUpCustomer,
  usd,
} from "../../../framework/mobile/bankApi";
import { backTo, isOpen } from "../../../framework/mobile/look";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { signedIn } from "../../../framework/mobile/steps";
import { AccountPage } from "../../../framework/mobile/pom/money/AccountPage";
import { CardsPage } from "../../../framework/mobile/pom/money/CardsPage";
import { HomePage } from "../../../framework/mobile/pom/home/HomePage";
import { MorePage } from "../../../framework/mobile/pom/shell/MorePage";
import { NotificationsPage } from "../../../framework/mobile/pom/you/NotificationsPage";
import { PayHomePage } from "../../../framework/mobile/pom/money/PayHomePage";
import { PracticePage } from "../../../framework/mobile/pom/practice/PracticePage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";

// The screens, found by their testIDs.
const home = new HomePage();
const account = new AccountPage();
const notifications = new NotificationsPage();
const pay = new PayHomePage();
const cards = new CardsPage();
const more = new MorePage();
const practice = new PracticePage();
const tabs = new Tabs();

describe("Sanity: the tabs and Home in the phone app", () => {
  it("the five tabs each open their screen", async () => {
    expected("Pay, Cards, Practice, More and Home each open from their tab");
    await signedIn("mobile-sanity-tabs");
    await step("press each tab", async () => {
      await tabs.pay.click();
      await isOpen("Pay", pay);
      await tabs.cards.click();
      await isOpen("Cards", cards);
      await tabs.practice.click();
      await isOpen("Practice", practice);
      await tabs.more.click();
      await isOpen("More", more);
      await tabs.home.click();
      await isOpen("Home", home);
    });
  });

  it("Home: an account's line and the bell each open their screen", async () => {
    expected(
      "Checking opens its account with its own balance, the bell opens Notifications, and Back returns to Home from both",
    );
    const customer = await signedIn("mobile-sanity-home");
    const [checking] = (await accountsOf(customer)).accounts;
    await step("Checking's line opens Checking", async () => {
      await home.account(checking.id).click();
      await isOpen("the account", account);
      await expect(account.balance).toHaveText(usd(checking.balanceCents), {
        message: "it is Checking, with the bank's balance",
      });
      await backTo("Home", home);
    });
    await step("the bell opens Notifications", async () => {
      await home.notifications.click();
      await isOpen("Notifications", notifications);
      await backTo("Home", home);
    });
  });

  it("An account: Show older adds the older lines", async () => {
    expected(
      "21 deposits after the opening one: 20 of 22 lines show, Show older makes it 22 of 22, and the button goes",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    const [checking] = (await accountsOf(customer)).accounts;
    await step("pay 21 deposits into Checking by API", async () => {
      for (let i = 1; i <= 21; i += 1) {
        await deposit(customer, checking.id, 100 + i);
      }
    });
    const lines = (await historyOf(customer, checking.id)).length;
    await signInOnPhone(customer, uniqueRunKey("mobile-sanity-account"));
    await home.account(checking.id).click();
    await isOpen("the account", account);
    await step("press Show older", async () => {
      await expect(await scrollTo(account.count)).toHaveText(
        `20 of ${lines} shown`,
        { message: "the first page shows 20 lines" },
      );
      await (await scrollTo(account.showOlder)).click();
      await account.showOlder.waitForExist({
        reverse: true,
        timeoutMsg: "the next page never came in",
      });
      await expect(await scrollTo(account.count)).toHaveText(
        `${lines} of ${lines} shown`,
        { message: "every line shows, and there is nothing older" },
      );
    });
  });

  it("Notifications: pressing one takes its dot off, and Mark all as read clears the rest", async () => {
    expected(
      "two payments, two dots: pressing one leaves one dot; Mark all as read leaves none and greys itself out; Home's bell has no count",
    );
    // A customer paid twice.
    const customer = await step(
      "sign up a customer, and pay them twice",
      async () => {
        const payer = await signUpCustomer("Sanity Payer");
        const paid = await signUpCustomer();
        const fromAccountId = (await accountsOf(payer)).accounts[0].id;
        const toAccountNumber = (await accountsOf(paid)).accounts[0].number;
        for (const amountCents of [500, 600]) {
          await sendMoney(payer, {
            fromAccountId,
            toAccountNumber,
            amountCents,
          });
        }
        return paid;
      },
    );
    const [second, first] = await notificationsOf(customer);
    await signInOnPhone(customer, uniqueRunKey("mobile-sanity-notifications"));
    await expect(home.unread).toHaveText("2", {
      message: "the bell counts both payments",
    });
    await home.notifications.click();
    await isOpen("Notifications", notifications);
    await step("press the first one", async () => {
      await notifications.row(first.id).click();
      await notifications.unreadDot(first.id).waitForExist({
        reverse: true,
        timeoutMsg: "the dot stayed on a notification that was pressed",
      });
      await expect(notifications.unreadDot(second.id)).toBeDisplayed({
        message: "the other one keeps its dot",
      });
    });
    await step("press Mark all as read", async () => {
      await notifications.markAll.click();
      await notifications.unreadDot(second.id).waitForExist({
        reverse: true,
        timeoutMsg: "a dot stayed after Mark all as read",
      });
      await expect(notifications.markAll).toBeDisabled({
        message: "with nothing unread, the button is greyed out",
      });
    });
    await step("Home's bell has no count", async () => {
      await backTo("Home", home);
      await home.unread.waitForExist({
        reverse: true,
        timeoutMsg: "the bell kept its count",
      });
    });
  });
});
