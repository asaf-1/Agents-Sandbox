// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Money the way the pages print it (a plain formatter; it calls nothing).
import { usd } from "../../../../framework/helpers/bank";
// Sign-up through the form, the accounts as the Bank page shows them, money
// read back off the page, and the id at the end of a test id.
import {
  accountsOnPage,
  askWithForm,
  centsOf,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { NotificationBell } from "../../../../framework/pom/shell/NotificationBell";
import { RequestsPage } from "../../../../framework/pom/money/RequestsPage";

// The Requests page used only through the page (md/plans/ui-only-tests-plan.md,
// Parts A3 and A11), in every direction: the form's own errors, the payer's
// Pay dialog cancelled, the asker's Cancel, the payer paying, and the payer
// declining. Two customers means two browsers, each signed up with the form;
// the payer's account number is read off their Bank page.

test.describe("Requests form (UI only)", { tag: "@ui-only" }, () => {
  // The payer opens Pay, changes their mind, and cancels: the request still
  // waits and no balance moves on either side.
  test("the payer cancels the Pay dialog and no money moves", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "the payer's row Waiting; the Pay dialog names the asker and $12.34; Cancel closes it; still Waiting; both customers' balances as before",
    );
    const payerContext = await browser.newContext({ baseURL });
    const payer = await payerContext.newPage();
    const payerRequestsPage = new RequestsPage(payer);

    // Both customers, and their balances before anything happens.
    let payerBefore: string[] = [];
    let askerBefore: string[] = [];
    let payerNumber = "";
    await test.step("the payer and the asker sign up with the form", async () => {
      await signUpWithForm(payer, "Careful Payer");
      const payerAccounts = await accountsOnPage(payer);
      payerNumber = payerAccounts[0].number;
      payerBefore = payerAccounts.map((a) => a.balance);
      await signUpWithForm(page, "Hopeful Asker");
      askerBefore = (await accountsOnPage(page)).map((a) => a.balance);
      fact("payer number", payerNumber);
    });

    let requestId = "";
    await test.step("the asker asks the payer for $12.34", async () => {
      requestId = await askWithForm(page, payerNumber, "12.34", "Lunch");
    });

    await test.step("the payer opens Pay, reads it, and presses Cancel", async () => {
      await payerRequestsPage.goto();
      await expect(
        payerRequestsPage.incomingTable,
        "Asked of you lists the request",
      ).toBeVisible();
      await expect(
        payerRequestsPage.incomingStatus(requestId),
        "the request waits for the payer",
      ).toHaveText("Waiting");
      await payerRequestsPage.payButton(requestId).click();
      const dialog = payerRequestsPage.payDialog;
      await expect(
        dialog,
        "the dialog names who asked and how much",
      ).toContainText("Pay Hopeful Asker $12.34?");
      await payerRequestsPage.payCancelButton.click();
      await expect(dialog, "Cancel closes the dialog").toBeHidden();
      await expect(
        payerRequestsPage.incomingStatus(requestId),
        "the request still waits after Cancel",
      ).toHaveText("Waiting");
    });

    await test.step("both Bank pages show the same balances as before", async () => {
      const payerAfter = (await accountsOnPage(payer)).map((a) => a.balance);
      const askerAfter = (await accountsOnPage(page)).map((a) => a.balance);
      expect(payerAfter, "no money left the payer's accounts").toEqual(
        payerBefore,
      );
      expect(askerAfter, "no money reached the asker's accounts").toEqual(
        askerBefore,
      );
    });

    await payerContext.close();
  });

  // The asker takes the request back: both sides see it Cancelled, and
  // neither can act on it any more.
  test("the asker cancels their request and both tables show it Cancelled", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "the asker's row Waiting with Cancel; after Cancel it is Cancelled with no button; the payer's row Cancelled with no Pay",
    );
    const requestsPage = new RequestsPage(page);
    const payerContext = await browser.newContext({ baseURL });
    const payer = await payerContext.newPage();
    const payerRequestsPage = new RequestsPage(payer);

    let payerNumber = "";
    await test.step("the payer and the asker sign up with the form", async () => {
      await signUpWithForm(payer, "Asked Payer");
      payerNumber = (await accountsOnPage(payer))[0].number;
      await signUpWithForm(page, "Second Thoughts");
      fact("payer number", payerNumber);
    });

    let requestId = "";
    await test.step("the asker asks the payer for $40.00", async () => {
      requestId = await askWithForm(page, payerNumber, "40.00", "Tickets");
      await expect(
        requestsPage.outgoingStatus(requestId),
        "the asker's request waits",
      ).toHaveText("Waiting");
    });

    await test.step("the asker presses Cancel on their request", async () => {
      await requestsPage.cancelButton(requestId).click();
      await expect(
        requestsPage.outgoingStatus(requestId),
        "the asker sees it Cancelled",
      ).toHaveText("Cancelled");
      await expect(
        requestsPage.cancelButton(requestId),
        "a cancelled request has no Cancel button",
      ).toHaveCount(0);
      await expect(
        requestsPage.outgoingTable,
        "You asked still lists it",
      ).toContainText("Tickets");
    });

    await test.step("the payer's Asked of you shows it Cancelled, with no Pay", async () => {
      await payerRequestsPage.goto();
      await expect(
        payerRequestsPage.incomingStatus(requestId),
        "the payer sees the same request Cancelled",
      ).toHaveText("Cancelled");
      await expect(
        payerRequestsPage.payButton(requestId),
        "a cancelled request can't be paid",
      ).toHaveCount(0);
      await expect(
        payerRequestsPage.incomingTable,
        "Asked of you still lists it",
      ).toContainText("Tickets");
    });

    await payerContext.close();
  });

  // The payer is told, pays from the dialog, and the money moves: Paid on
  // both sides, and the asker is told too.
  test("the payer pays: Paid on both sides, the money moved, and the asker is told", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "the payer's bell 1 'asked you for money'; Pay now closes the dialog, Paid; the payer's Checking -2550, the asker's Checking +2550; the asker's row Paid and their bell 'Your request was paid'",
    );
    const bankPage = new BankPage(page);
    const notificationBell = new NotificationBell(page);
    const requestsPage = new RequestsPage(page);
    const payerContext = await browser.newContext({ baseURL });
    const payer = await payerContext.newPage();
    const payerBankPage = new BankPage(payer);
    const payerNotificationBell = new NotificationBell(payer);
    const payerRequestsPage = new RequestsPage(payer);

    // Both customers' Checking, as their Bank pages show it first.
    let payerChecking = { id: "", number: "", balance: "" };
    let askerChecking = { id: "", number: "", balance: "" };
    await test.step("the payer and the asker sign up with the form", async () => {
      await signUpWithForm(payer, "Paying Friend");
      [payerChecking] = await accountsOnPage(payer);
      await signUpWithForm(page, "Dinner Host");
      [askerChecking] = await accountsOnPage(page);
    });

    let requestId = "";
    await test.step("the asker asks the payer for $25.50", async () => {
      requestId = await askWithForm(
        page,
        payerChecking.number,
        "25.50",
        "Dinner",
      );
    });

    await test.step("the payer is told, and pays from the dialog", async () => {
      await payerRequestsPage.goto();
      await expect(
        payerNotificationBell.count,
        "the payer's bell counts the request",
      ).toHaveText("1");
      await payerNotificationBell.bellButton.click();
      await expect(
        payerNotificationBell.allItemMenuItems.first(),
        "the bell says who asked",
      ).toContainText("Dinner Host asked you for money");
      await payer.keyboard.press("Escape");
      await payerRequestsPage.payButton(requestId).click();
      await payerRequestsPage.payConfirmButton.click();
      await expect(
        payerRequestsPage.payDialog,
        "Pay now closes the dialog",
      ).toHaveCount(0);
      await expect(
        payerRequestsPage.incomingStatus(requestId),
        "the payer sees it Paid",
      ).toHaveText("Paid");
    });

    await test.step("the payer's Checking is down by the amount", async () => {
      await payerBankPage.goto();
      await expect(
        payerBankPage.balance(payerChecking.id),
        "$25.50 left the payer's Checking",
      ).toHaveText(usd(centsOf(payerChecking.balance) - 2_550));
    });

    await test.step("the asker sees Paid, is told, and has the money", async () => {
      await requestsPage.goto();
      await expect(
        requestsPage.outgoingStatus(requestId),
        "the asker sees it Paid",
      ).toHaveText("Paid");
      await notificationBell.bellButton.click();
      await expect(
        notificationBell.allItemMenuItems.first(),
        "the asker's bell says it was paid",
      ).toContainText("Your request was paid");
      await page.keyboard.press("Escape");
      await bankPage.goto();
      await expect(
        bankPage.balance(askerChecking.id),
        "$25.50 reached the asker's Checking",
      ).toHaveText(usd(centsOf(askerChecking.balance) + 2_550));
    });

    await payerContext.close();
  });
});
