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
  type AccountOnPage,
} from "../../../../framework/helpers/bankUi";
// The Transfer screen.
import { TransferPage } from "../../../../framework/pom/money/TransferPage";
// The page objects of the screens used here, shared with the other tests.
import { BankAccountPage } from "../../../../framework/pom/money/BankAccountPage";
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { NotificationBell } from "../../../../framework/pom/shell/NotificationBell";

// The unhappy side of react-bank-transfer-flow.spec.ts, used only through the
// page: every wrong transfer is refused with its reason, on the form or at
// Confirm, and no money moves on either side. Screens: Bank, Transfer, the
// account page, the bell.

test.describe("Transfers, refused (UI only)", { tag: "@ui-only" }, () => {
  // One customer gets each field wrong, then a number nobody has.
  test("every wrong transfer is refused with its reason, and no money moves", async ({
    page,
  }) => {
    expected(
      "no target, no amount, zero, a minus, one cent too much, a bad number and the sender's own number are each named under their field; an unknown number is refused at Confirm; both balances and the history stay as they were",
    );
    const bankAccountPage = new BankAccountPage(page);
    const bankPage = new BankPage(page);

    const transferPage = new TransferPage(page);
    const accounts =
      await test.step("sign up with the form and read both accounts", async () => {
        await signUpWithForm(page, "Refused Sender");
        return accountsOnPage(page);
      });
    const [checking, savings] = accounts;
    const checkingCents = centsOf(checking.balance);

    await test.step("no account picked to send to", async () => {
      await bankPage.accountTransferLink(checking.id).click();
      await transferPage.amountInput.fill("10");
      await transferPage.memoInput.fill("Never sent");
      await transferPage.reviewButton.click();
      await expect(
        transferPage.toAccountError,
        "the form asks for the account",
      ).toHaveText("Pick the account to send to.");
    });

    await test.step("amounts that can't be sent", async () => {
      await transferPage.toAccountSelect.selectOption(savings.id);
      // What is typed, and what the form says about it.
      const refused: [string, string][] = [
        ["", "Enter an amount like 250.00."],
        ["0", "Enter an amount above zero."],
        ["-50", "Enter an amount above zero."],
        [
          ((checkingCents + 1) / 100).toFixed(2),
          `Checking holds ${usd(checkingCents)}.`,
        ],
      ];
      for (const [typed, message] of refused) {
        await transferPage.amountInput.fill(typed);
        await transferPage.reviewButton.click();
        await expect(
          transferPage.amountError,
          `"${typed}" is refused`,
        ).toHaveText(message);
      }
    });

    await test.step("account numbers that can't be sent to", async () => {
      await transferPage.amountInput.fill("10");
      await transferPage.toOtherButton.click();
      // What is typed, and what the form says about it.
      const refused: [string, string][] = [
        ["PB-12", "Enter an account number like PB-1234-5678."],
        [checking.number, "Pick a different account from the one sending."],
      ];
      for (const [typed, message] of refused) {
        await transferPage.toNumberInput.fill(typed);
        await transferPage.reviewButton.click();
        await expect(
          transferPage.toNumberError,
          `${typed} is refused`,
        ).toHaveText(message);
      }
      await expect(
        transferPage.summary,
        "nothing so far reached the review",
      ).toHaveCount(0);
    });

    await test.step("a number nobody has is refused at Confirm", async () => {
      await transferPage.toNumberInput.fill("PB-0000-0000");
      await transferPage.reviewButton.click();
      await transferPage.confirmButton.click();
      await expect(
        transferPage.error,
        "the bank says nobody has it",
      ).toHaveText("There's no account with that number.");
      await expect(transferPage.receipt, "and there is no receipt").toHaveCount(
        0,
      );
    });

    await test.step("both balances and the history are as they were", async () => {
      expect(
        await accountsOnPage(page),
        "the Bank page shows the same accounts and balances",
      ).toEqual(accounts);
      await bankPage.viewLink(checking.id).click();
      await expect(
        bankAccountPage.table,
        "Checking's history is shown",
      ).toBeVisible();
      await expect(
        bankAccountPage.table,
        "and has no line from any of these tries",
      ).not.toContainText("Never sent");
    });
  });

  // The form was right when it was filled in; the money left before Confirm.
  test("money spent in another tab: Confirm is refused, and the receiver gets nothing", async ({
    page,
    browser,
    baseURL,
  }) => {
    // Two browsers and two sign-ups: three times the usual limit, like the
    // other two-sided flows, so a slower GitHub runner doesn't cut it off.
    test.slow();
    expected(
      "all of Checking reviewed for another customer; $1 moved to Savings in a second tab; Confirm says 'The account doesn't have enough money for this transfer.'; only the $1 moved; the receiver's balances and bell are unchanged",
    );
    const bankPage = new BankPage(page);
    const receiverContext = await browser.newContext({ baseURL });
    const receiver = await receiverContext.newPage();
    const receiverNotificationBell = new NotificationBell(receiver);
    const transferPage = new TransferPage(page);

    let receiverAccounts: AccountOnPage[] = [];
    await test.step("the receiver signs up with the form", async () => {
      await signUpWithForm(receiver, "Waiting Receiver");
      receiverAccounts = await accountsOnPage(receiver);
    });

    const [checking, savings] =
      await test.step("the sender signs up and reads both accounts", async () => {
        await signUpWithForm(page, "Two Tab Sender");
        return accountsOnPage(page);
      });
    const checkingCents = centsOf(checking.balance);

    await test.step("the sender reviews all of Checking for the receiver", async () => {
      await bankPage.accountTransferLink(checking.id).click();
      await transferPage.fillToNumber(
        receiverAccounts[0].number,
        (checkingCents / 100).toFixed(2),
      );
      await transferPage.reviewButton.click();
      await expect(
        transferPage.summaryAmount,
        "the review accepts the whole balance",
      ).toHaveText(checking.balance);
    });

    await test.step("in a second tab, $1 goes to Savings first", async () => {
      const secondTab = await page.context().newPage();
      const secondTransferPage = new TransferPage(secondTab);
      await secondTransferPage.goto(`?from=${checking.id}`);
      await secondTransferPage.fillToOwnAccount(savings.id, "1");
      await secondTransferPage.reviewButton.click();
      await secondTransferPage.confirmButton.click();
      await expect(
        secondTransferPage.receiptAmount,
        "the dollar is sent",
      ).toHaveText("$1.00");
      await secondTab.close();
    });

    await test.step("back in the first tab, Confirm is refused", async () => {
      await transferPage.confirmButton.click();
      await expect(
        transferPage.error,
        "the bank says the money isn't there",
      ).toHaveText("The account doesn't have enough money for this transfer.");
      await expect(transferPage.receipt, "and there is no receipt").toHaveCount(
        0,
      );
    });

    await test.step("only the dollar moved for the sender", async () => {
      await bankPage.goto();
      await expect(
        bankPage.balance(checking.id),
        "Checking is down by $1",
      ).toHaveText(usd(checkingCents - 100));
      await expect(
        bankPage.balance(savings.id),
        "Savings is up by $1",
      ).toHaveText(usd(centsOf(savings.balance) + 100));
    });

    await test.step("the receiver has the same money and no notification", async () => {
      expect(
        await accountsOnPage(receiver),
        "the receiver's accounts are unchanged",
      ).toEqual(receiverAccounts);
      await expect(
        receiverNotificationBell.count,
        "and the bell has nothing new",
      ).toHaveCount(0);
      fact("receiver", receiverAccounts[0].number);
    });

    await receiverContext.close();
  });
});
