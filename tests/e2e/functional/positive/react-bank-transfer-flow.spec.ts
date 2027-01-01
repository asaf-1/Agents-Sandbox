// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Money the way the pages print it (a plain formatter; it calls nothing).
import { usd } from "../../../../framework/helpers/bank";
// Sign-up through the form, the accounts as the Bank page shows them, and
// money read back off the page.
import {
  accountsOnPage,
  centsOf,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The Transfer screen.
import { TransferPage } from "../../../../framework/pom/money/TransferPage";
// The page objects of the screens used here, shared with the other tests.
import { BankAccountPage } from "../../../../framework/pom/money/BankAccountPage";
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { NotificationBell } from "../../../../framework/pom/shell/NotificationBell";
import { NotificationsPage } from "../../../../framework/pom/you/NotificationsPage";

// Moving money, used only through the page (md/plans/ui-only-tests-plan.md,
// Part A+, A9), in both directions: between the customer's own accounts, and
// to another customer, who sees it arrive. Screens: Bank, Transfer, the
// account page, the bell and Notifications. Every balance expected is worked
// out from the one the page showed first.

test.describe("Transfers (UI only)", { tag: "@ui-only" }, () => {
  // Own accounts: the form, the review, Back to change the amount, the
  // receipt, then the Bank page and both account pages.
  test("Checking to Savings goes form, review, Back, receipt, and both account pages show it", async ({
    page,
  }) => {
    expected(
      "review $1,250.50; Back keeps the form, $300.25 reviewed and confirmed; receipt and Bank page: Checking -30025, Savings +30025; each account page lists 'Rainy day' with -$300.25 / $300.25",
    );
    const bankAccountPage = new BankAccountPage(page);
    const bankPage = new BankPage(page);

    const transferPage = new TransferPage(page);

    await test.step("sign up with the form", async () => {
      await signUpWithForm(page, "Saving Mover");
    });

    // Both accounts as the Bank page shows them first.
    const [checking, savings] =
      await test.step("read both accounts on the Bank page", async () => {
        return accountsOnPage(page);
      });
    const checkingCents = centsOf(checking.balance);
    const savingsCents = centsOf(savings.balance);

    await test.step("press Transfer on Checking and fill in the form", async () => {
      await bankPage.accountTransferLink(checking.id).click();
      await expect(
        transferPage.fromSelect,
        "the form starts from Checking",
      ).toHaveValue(checking.id);
      await transferPage.fillToOwnAccount(savings.id, "1,250.50", "Rainy day");
      await transferPage.reviewButton.click();
      await expect(
        transferPage.summaryAmount,
        "the review shows the amount typed",
      ).toHaveText("$1,250.50");
    });

    await test.step("go Back, change the amount, and review again", async () => {
      await transferPage.backButton.click();
      await expect(
        transferPage.memoInput,
        "Back keeps what was typed",
      ).toHaveValue("Rainy day");
      await transferPage.amountInput.fill("300.25");
      await transferPage.reviewButton.click();
      await expect(
        transferPage.summaryAmount,
        "the review shows the new amount",
      ).toHaveText("$300.25");
      await expect(
        transferPage.summaryTo,
        "the review names Savings by its number",
      ).toContainText(savings.number);
    });

    await test.step("confirm and read the receipt", async () => {
      await transferPage.confirmButton.click();
      await expect(
        transferPage.receiptAmount,
        "the receipt shows the amount sent",
      ).toHaveText("$300.25");
      await expect(
        transferPage.receiptFromBalance,
        "the receipt shows Checking's new balance",
      ).toHaveText(usd(checkingCents - 30_025));
      fact("receipt", await transferPage.receiptId.innerText());
    });

    await test.step("Done: the Bank page shows both balances moved", async () => {
      await transferPage.doneLink.click();
      await expect(
        bankPage.balance(checking.id),
        "Checking is down by the amount",
      ).toHaveText(usd(checkingCents - 30_025));
      await expect(
        bankPage.balance(savings.id),
        "Savings is up by the amount",
      ).toHaveText(usd(savingsCents + 30_025));
    });

    // Each side of the transfer, on its own account page.
    for (const [account, amount] of [
      [checking, "-$300.25"],
      [savings, "$300.25"],
    ] as const) {
      await test.step(`open ${account.name}'s page: the transfer is in its history`, async () => {
        await bankPage.goto();
        await bankPage.viewLink(account.id).click();
        await expect(
          bankAccountPage.number,
          `the page is ${account.name}'s`,
        ).toContainText(account.number);
        const row = bankAccountPage.allRows.filter({ hasText: "Rainy day" });
        await expect(
          row,
          `${account.name} lists the transfer once`,
        ).toHaveCount(1);
        await expect(
          row,
          `${account.name}'s line shows ${amount}`,
        ).toContainText(amount);
      });
    }
  });

  // To another customer: the sender's receipt names their number, and the
  // receiver sees the money, the bell and the Notifications page.
  test("money sent to another customer reaches them: balance, bell, Notifications and history", async ({
    page,
    browser,
    baseURL,
  }) => {
    // One of the longest UI-only tests (10.4 s on the PC): three times the
    // usual limit, so a slower GitHub runner doesn't cut it off.
    test.slow();
    expected(
      "the receipt names the receiver's number; the receiver's Checking +7500; the bell 1; Notifications '1 unread.' with 'Money received' $75.00; clicking it opens Checking's history with 'Concert'; the bell clears",
    );
    const receiverContext = await browser.newContext({ baseURL });
    const receiver = await receiverContext.newPage();
    const receiverBankAccountPage = new BankAccountPage(receiver);
    const receiverBankPage = new BankPage(receiver);
    const receiverNotificationBell = new NotificationBell(receiver);
    const receiverNotificationsPage = new NotificationsPage(receiver);
    const transferPage = new TransferPage(page);

    // The receiver's Checking as their Bank page shows it, and no bell count.
    let receiverChecking = { id: "", number: "", balance: "" };
    await test.step("the receiver signs up with the form: no notifications", async () => {
      await signUpWithForm(receiver, "Ticket Seller");
      [receiverChecking] = await accountsOnPage(receiver);
      await expect(
        receiverNotificationBell.count,
        "a new customer has no notifications",
      ).toHaveCount(0);
      fact("receiver", receiverChecking.number);
    });

    await test.step("the sender signs up and sends $75 to that number", async () => {
      await signUpWithForm(page, "Concert Goer");
      await transferPage.goto();
      await transferPage.fillToNumber(receiverChecking.number, "75", "Concert");
      await transferPage.reviewButton.click();
      await transferPage.confirmButton.click();
      await expect(
        transferPage.receiptTo,
        "the receipt names the receiver's account",
      ).toHaveText(receiverChecking.number);
    });

    await test.step("the receiver's Bank page shows the money and the bell", async () => {
      await receiver.reload();
      await expect(
        receiverBankPage.balance(receiverChecking.id),
        "the receiver's Checking is up by $75",
      ).toHaveText(usd(centsOf(receiverChecking.balance) + 7_500));
      await expect(
        receiverNotificationBell.count,
        "the bell counts one new notification",
      ).toHaveText("1");
    });

    await test.step("the receiver opens Notifications from the bell", async () => {
      await receiverNotificationBell.bellButton.click();
      await receiverNotificationBell.seeAllMenuItem.click();
      await expect(
        receiverNotificationsPage.unread,
        "the page counts one unread",
      ).toHaveText("1 unread.");
      const note = receiverNotificationsPage.allNotificationButtons.first();
      await expect(note, "it says money arrived").toContainText(
        "Money received",
      );
      await expect(note, "with the amount").toContainText("$75.00");
    });

    await test.step("the notification opens Checking's history", async () => {
      await receiverNotificationsPage.allNotificationButtons.first().click();
      await expect(
        receiver,
        "the notification leads to the receiving account",
      ).toHaveURL(new RegExp(`/app/bank/accounts/${receiverChecking.id}$`));
      await expect(
        receiverBankAccountPage.table,
        "the history lists the sender's memo",
      ).toContainText("Concert");
      await expect(
        receiverNotificationBell.count,
        "the bell has nothing unread",
      ).toHaveCount(0);
    });

    await receiverContext.close();
  });
});
