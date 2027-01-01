// A planted bug on the phone (Part 5 of md/plans/mobile-app-plan.md): the
// bank's bankNotificationCount (the website's bank-money-bugs.spec.ts knows
// it too), armed for this test's run key only. The bell on Home counts every
// notification, read or not: after one is read and a second arrives, the bank
// (asked without the run key) counts 1 unread, but the bell says 2. The app
// passes its run key on every call, so a server-side bug reaches it with no
// change to the app.

// The run key; signing in; two customers, a transfer between them, the bank's
// count and arming the bug; the result block; the screens.
import { uniqueRunKey } from "../../../../framework/helpers/testData";
import { signInOnPhone } from "../../../../framework/mobile/app";
import {
  accountsOf,
  armBugs,
  sendMoney,
  signUpCustomer,
  unreadCount,
} from "../../../../framework/mobile/bankApi";
import { expected, fact, step } from "../../../../framework/mobile/resultBlock";
import { HomePage } from "../../../../framework/mobile/pom/home/HomePage";
import { NotificationsPage } from "../../../../framework/mobile/pom/you/NotificationsPage";

// The screens, found by their testIDs.
const home = new HomePage();
const notifications = new NotificationsPage();

describe("A planted bug in the phone app", () => {
  it("bankNotificationCount: the bell keeps its count after everything is read", async () => {
    expected(
      "with bankNotificationCount armed for the run key: after Mark all as read and a second payment, the bank without the key counts 1 unread, but Home's bell says 2",
    );

    // Two customers of the test's own: the sender pays the receiver, so the
    // receiver has one notification, unread.
    const sender = await step("sign up a sender of this test's own", () =>
      signUpCustomer("Phone Sender"),
    );
    const receiver = await step("sign up a receiver of this test's own", () =>
      signUpCustomer("Phone Receiver"),
    );
    const [from] = (await accountsOf(sender)).accounts;
    const [to] = (await accountsOf(receiver)).accounts;
    await step("the sender pays the receiver $5.00 by API", () =>
      sendMoney(sender, {
        fromAccountId: from.id,
        toAccountNumber: to.number,
        amountCents: 500,
      }),
    );
    expect(await unreadCount(receiver)).toBe(1);

    // The bug, for this run key only.
    const runKey = uniqueRunKey("mobile-bug-bell");
    await step("arm bankNotificationCount for the run key", () =>
      armBugs(runKey, ["bankNotificationCount"]),
    );

    // The receiver on the phone: one unread on the bell.
    await signInOnPhone(receiver, runKey);
    await expect(home.unread).toHaveText("1", {
      message: "the bell says 1 unread",
    });

    // Read everything; the bank (without the run key) counts none unread.
    await step("open the notifications and mark all as read", async () => {
      await home.notifications.click();
      await notifications.markAll.click();
      await driver.waitUntil(async () => (await unreadCount(receiver)) === 0, {
        timeoutMsg: "the bank never had the notification read",
      });
    });

    // A second payment: one unread again, and two in all.
    await step("the sender pays again; the bank counts 1 unread", async () => {
      await sendMoney(sender, {
        fromAccountId: from.id,
        toAccountNumber: to.number,
        amountCents: 500,
      });
      const real = await unreadCount(receiver);
      fact("bank's unread without the run key", real);
      expect(real).toBe(1);
    });

    // The bug: back on Home, the bell counts both, the read one too.
    await step("back on Home, the bell says 2, not 1", async () => {
      await driver.back();
      await expect(home.unread).toHaveText("2", {
        message:
          "with the bug armed, the bell counts every notification, read or not",
      });
    });
  });
});
