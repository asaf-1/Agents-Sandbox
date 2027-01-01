// axe-core's Playwright runner, which checks a page for accessibility problems.
import AxeBuilder from "@axe-core/playwright";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// The bank helpers: the demo people, accounts, transfers, sign in, sign up.
import {
  DEMO,
  moneyAccounts,
  sendMoney,
  signIn,
  signUpCustomer,
} from "../../../../framework/helpers/bank";
// Waits for what a page shows once its data has arrived.
import { waitForTestIds } from "../../../../framework/helpers/pageLoaded";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { BankAccountPage } from "../../../../framework/pom/money/BankAccountPage";
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { NotificationBell } from "../../../../framework/pom/shell/NotificationBell";
import { NotificationsPage } from "../../../../framework/pom/you/NotificationsPage";
import { RequestsPage } from "../../../../framework/pom/money/RequestsPage";
import { SupportInboxPage } from "../../../../framework/pom/back-office/SupportInboxPage";
import { SupportPage } from "../../../../framework/pom/you/SupportPage";
import { TicketPage } from "../../../../framework/pom/you/TicketPage";
// The bank's API, every call in one place.
import { BankApi } from "../../../../framework/api/BankApi";

// Sandbox Bank connected flows in the React app: two people (or a customer
// and staff), each in their own browser, and what one does appears on the
// other's screens. The other side reloads instead of waiting for the 15-second
// refresh, so the tests stay quick and deterministic.

test.describe("Sandbox Bank connected flows (/app)", () => {
  // Money from another customer shows a count on the bell, and the
  // notification opens the account history with that payment.
  test("money from another customer lights the bell, which leads to the history", async ({
    page,
    request,
  }) => {
    expected(
      "no count; after $42 arrives the bell reads 1; the item says 'Money received' $42.00 and opens the account, where 'Lunch' is listed and the count is gone",
    );
    const bankAccountPage = new BankAccountPage(page);
    const bankPage = new BankPage(page);
    const notificationBell = new NotificationBell(page);
    // The customer in the browser, and a sender through `request`.
    await signUpCustomer(page.request, "Bell Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    await signUpCustomer(request, "Bell Sender");
    const [theirs] = (await moneyAccounts(request)).accounts;
    fact("checking", checking.id);

    // No notifications yet.
    await bankPage.goto();
    await expect(notificationBell.bellButton).toBeVisible();
    await expect(notificationBell.count).toHaveCount(0);

    // The sender pays $42 with the memo "Lunch"; the bell shows 1.
    await sendMoney(request, {
      fromAccountId: theirs.id,
      toAccountNumber: checking.number,
      amountCents: 4_200,
      memo: "Lunch",
    });
    await page.reload();
    await expect(notificationBell.count).toHaveText("1");
    await notificationBell.bellButton.click();
    const item = notificationBell.allItemMenuItems.first();
    await expect(item).toContainText("Money received");
    await expect(item).toContainText("$42.00");
    await item.click();

    // The notification opened the account, where the payment is listed.
    await expect(page).toHaveURL(
      new RegExp(`/app/bank/accounts/${checking.id}$`),
    );
    await expect(bankAccountPage.table).toContainText("Lunch");
    await expect(notificationBell.count).toHaveCount(0);
  });

  // One customer asks for money; the other sees it, pays it, and both pages say Paid.
  test("ask for money, the other customer pays it, and both screens agree", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "the asker's row says Waiting; the payer is told, sees the request and pays it; both rows say Paid; the asker is told 'Your request was paid'",
    );
    const notificationBell = new NotificationBell(page);
    const requestsPage = new RequestsPage(page);

    // The asker in this page, and the payer in a second browser.
    await signUpCustomer(page.request, "Request Asker");
    const payerContext = await browser.newContext({ baseURL });
    const payer = await payerContext.newPage();
    const payerNotificationBell = new NotificationBell(payer);
    const payerRequestsPage = new RequestsPage(payer);
    await signUpCustomer(payer.request, "Request Payer");
    const [theirs] = (await moneyAccounts(payer.request)).accounts;
    fact("payer acct", theirs.number);

    // Ask the payer for $25 for concert tickets.
    await requestsPage.goto();
    await requestsPage.fromInput.fill(theirs.number);
    await requestsPage.amountInput.fill("25");
    await requestsPage.memoInput.fill("Concert tickets");
    await requestsPage.submitButton.click();
    await expect(requestsPage.sent).toContainText("$25.00");
    const outgoing = requestsPage.allOutgoingRows;
    await expect(outgoing).toContainText("Waiting");

    // The payer sees it, is told about it, and pays.
    await payerRequestsPage.goto();
    await expect(payerNotificationBell.count).toHaveText("1");
    const incoming = payerRequestsPage.allIncomingRows;
    await expect(incoming).toContainText("Request Asker");
    await expect(incoming).toContainText("Concert tickets");
    await payerRequestsPage.payButtonIn(incoming).click();
    await payerRequestsPage.payConfirmButton.click();
    await expect(payerRequestsPage.payDialog).toHaveCount(0);
    await expect(incoming).toContainText("Paid");

    // The asker's page agrees, and the asker is told.
    await page.reload();
    await expect(outgoing).toContainText("Paid");
    await expect(notificationBell.count).toHaveText("1");
    await notificationBell.bellButton.click();
    await expect(notificationBell.allItemMenuItems.first()).toContainText(
      "Your request was paid",
    );
    await payerContext.close();
  });

  // The Pay dialog when the payer's accounts list arrives after the requests
  // list, as on a busy PC. It used to keep "no account": Pay sent an empty
  // account, the server said "Pick the account to pay from" and the dialog
  // stayed open (2026-11-16). The test holds the list back until the dialog
  // is open, so that order happens every time, by the test's own hand and not
  // by a timer (the iron rule against flaky tests, 2026-12-13).
  test("pay works when the accounts list arrives after the requests", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "with the payer's accounts held back until Pay is open, Pay now waits (disabled), then sends the payer's first account, closes the dialog, and the row says Paid",
    );
    const bankApi = new BankApi(page.request);
    // The asker asks the payer for $12.50 through the API.
    await signUpCustomer(page.request, "Late Asker");
    const [mine] = (await moneyAccounts(page.request)).accounts;
    const payerContext = await browser.newContext({ baseURL });
    const payer = await payerContext.newPage();
    const payerRequestsPage = new RequestsPage(payer);
    await signUpCustomer(payer.request, "Late Payer");
    const [theirs] = (await moneyAccounts(payer.request)).accounts;
    const created = await bankApi.requests.askForMoney({
      data: {
        toAccountId: mine.id,
        fromAccountNumber: theirs.number,
        amountCents: 1_250,
      },
    });
    const { request: asked } = await created.json();
    fact("requestId", asked.id);

    // The payer's accounts list is held back until the test lets it go.
    let releaseAccounts!: () => void;
    const accountsHeld = new Promise<void>((resolve) => {
      releaseAccounts = resolve;
    });
    await payer.route("**/api/bank/accounts*", async (route) => {
      if (route.request().method() === "GET") await accountsHeld;
      await route.continue();
    });

    // The payer opens Pay while the accounts are still on their way: Pay now
    // waits (it is disabled with no account to pay from).
    await payerRequestsPage.goto();
    await payerRequestsPage.payButton(asked.id).click();
    await expect(
      payerRequestsPage.payConfirmButton,
      "Pay now waits while the payer's accounts are on their way",
    ).toBeDisabled();

    // The accounts arrive; the payment goes from the payer's first account
    // and goes through.
    releaseAccounts();
    const answered = payer.waitForResponse((response) =>
      response.url().includes(`/api/bank/requests/${asked.id}/pay`),
    );
    await payerRequestsPage.payConfirmButton.click();
    const response = await answered;
    const sent = response.request().postDataJSON();
    fact("fromAccountId sent", sent.fromAccountId);
    fact("answer", response.status());
    expect(sent.fromAccountId).toBe(theirs.id);
    expect(response.ok()).toBe(true);
    await expect(payerRequestsPage.payDialog).toHaveCount(0);
    await expect(payerRequestsPage.incomingStatus(asked.id)).toHaveText("Paid");
    await payerContext.close();
  });

  // A customer reports a transaction from the history, staff answer and
  // solve it, and the customer sees the answer.
  test("report a problem on a transaction, staff answer, the customer sees it", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "a ticket about 'Opening deposit', Open; staff see it Open, answer (Answered) and solve (Solved); the customer sees the answer, Solved, and 2 notifications",
    );
    const bankAccountPage = new BankAccountPage(page);
    const notificationBell = new NotificationBell(page);
    const supportPage = new SupportPage(page);
    const ticketPage = new TicketPage(page);
    // The customer reports their first transaction from the account page.
    await signUpCustomer(page.request, "Reporting Customer");
    const [checking] = (await moneyAccounts(page.request)).accounts;
    await bankAccountPage.goto(checking.id);
    await bankAccountPage.allActionsButtons.first().click();
    await bankAccountPage.allReportMenuItems.first().click();
    await expect(supportPage.about).toContainText("Opening deposit");
    await supportPage.bodyInput.fill("Where does this money come from?");
    await supportPage.submitButton.click();
    await expect(ticketPage.transaction).toContainText("Opening deposit");
    await expect(ticketPage.status).toHaveText("Open");
    // The ticket's id is the last part of the page's address.
    const ticketUrl = page.url();
    const ticketId = ticketUrl.split("/support/")[1];
    fact("ticketId", ticketId);

    // The demo Admin, in their own browser, answers it and marks it solved.
    const staffContext = await browser.newContext({ baseURL });
    const staff = await staffContext.newPage();
    const staffSupportInboxPage = new SupportInboxPage(staff);
    const staffTicketPage = new TicketPage(staff);
    await signIn(staff.request, DEMO.admin);
    await staffSupportInboxPage.goto();
    await expect(staffSupportInboxPage.status(ticketId)).toHaveText("Open");
    await staffSupportInboxPage.openLink(ticketId).click();
    await staffTicketPage.replyInput.fill(
      "It's the $25,000 every customer starts with.",
    );
    await staffTicketPage.replySendButton.click();
    await expect(staffTicketPage.status).toHaveText("Answered");
    await staffTicketPage.solveButton.click();
    await expect(staffTicketPage.status).toHaveText("Solved");

    // The customer sees the answer, the Solved status, and two notifications.
    await page.reload();
    await expect(ticketPage.thread).toContainText("every customer starts with");
    await expect(ticketPage.status).toHaveText("Solved");
    await expect(notificationBell.count).toHaveText("2");
    await staffContext.close();
  });

  // The demo customer has a welcome notification and one solved, read-only ticket.
  test("the demo customer reads a solved ticket and a welcome note", async ({
    page,
  }) => {
    expected(
      "'Welcome to Sandbox Bank' in notifications; the support demo note, no form; the first ticket Solved with 3 messages, read-only",
    );
    const notificationsPage = new NotificationsPage(page);
    const supportPage = new SupportPage(page);
    const ticketPage = new TicketPage(page);
    await signIn(page.request, DEMO.customer);
    await notificationsPage.goto();
    await expect(notificationsPage.list).toContainText(
      "Welcome to Sandbox Bank",
    );
    await supportPage.goto();
    await expect(supportPage.demoNote).toBeVisible();
    await expect(supportPage.form).toHaveCount(0);
    // Open the first ticket.
    await supportPage.allLinks.first().click();
    await expect(ticketPage.status).toHaveText("Solved");
    await expect(ticketPage.allMessages).toHaveCount(3);
    await expect(ticketPage.readonly).toBeVisible();
  });

  // Requests, Notifications, Support and a ticket page pass axe.
  test("the connected pages pass an accessibility scan", async ({ page }) => {
    expected(
      "no axe violations in the main area of requests, notifications, support and the ticket page",
    );
    const bankApi = new BankApi(page.request);
    const appShell = new AppShell(page);
    // A new customer with one ticket.
    await signUpCustomer(page.request, "Accessible Connected Customer");
    const { ticket } = await (
      await bankApi.support.openTicket({
        data: { subject: "A question", body: "Just checking." },
      })
    ).json();
    fact("ticketId", ticket.id);
    // Scan each page's main area, once it shows its data (the scan reads the
    // filled page; no network-quiet guess).
    const pages: [string, string[][]][] = [
      [
        "/app/bank/requests",
        [
          ["request-form"],
          ["incoming-table", "incoming-empty"],
          ["outgoing-table", "outgoing-empty"],
        ],
      ],
      ["/app/notifications", [["notifications-list", "notifications-empty"]]],
      ["/app/support", [["tickets-list", "tickets-empty"]]],
      [`/app/support/${ticket.id}`, [["ticket-thread"]]],
    ];
    for (const [path, parts] of pages) {
      await page.goto(path);
      await expect(appShell.heading).toBeVisible();
      await waitForTestIds(page, ...parts);
      const results = await new AxeBuilder({ page })
        .include('[data-testid="app-main"]')
        .analyze();
      expect(
        results.violations,
        `${path}: ${JSON.stringify(results.violations.map((v) => v.id))}`,
      ).toEqual([]);
    }
  });
});
