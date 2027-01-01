// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Sign-up and sign-in through the forms, the accounts as the Bank page shows
// them, and the id at the end of a test id.
import {
  accountsOnPage,
  idFromTestId,
  sendTicket,
  signInStaffWithForm,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../../framework/pom/shell/AppShell";
import { BankAccountPage } from "../../../../framework/pom/money/BankAccountPage";
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { SupportInboxPage } from "../../../../framework/pom/back-office/SupportInboxPage";
import { SupportPage } from "../../../../framework/pom/you/SupportPage";
import { TicketPage } from "../../../../framework/pom/you/TicketPage";

// The Support form, the customer's ticket list, and the staff inbox, used only
// through the page (md/plans/ui-only-tests-plan.md, Parts A2 and A12), in
// every direction: customer to staff and back, a report from an account's
// history, and someone else's ticket. Every customer signs up with the form,
// staff sign in with the Log in form, and every check reads the screen: no
// test here calls the API.

test.describe("Support form (UI only)", { tag: "@ui-only" }, () => {
  // A ticket written on the Support page opens on its own page and is listed
  // under "Your tickets".
  test("a ticket opened from the Support form shows in the customer's list", async ({
    page,
  }) => {
    expected(
      "no tickets at first; Send opens the ticket, Open, with the message; back on Support the list names it, Open",
    );
    const appShell = new AppShell(page);
    const supportPage = new SupportPage(page);
    const ticketPage = new TicketPage(page);
    const subject = "My card was charged twice";
    const message = "I see the same coffee twice on my statement.";
    fact("subject", subject);

    await test.step("sign up with the form", async () => {
      await signUpWithForm(page, "Ticket Writer");
    });

    await test.step("open Support: no tickets yet", async () => {
      await supportPage.goto();
      await expect(
        supportPage.ticketsEmpty,
        "a new customer has no tickets",
      ).toHaveText("No tickets yet.");
    });

    // Send opens the ticket's own page; its id is the end of the address.
    let ticketId = "";
    await test.step("write a subject and a message, press Send to support", async () => {
      await supportPage.subjectInput.fill(subject);
      await supportPage.bodyInput.fill(message);
      await supportPage.submitButton.click();
      await expect(page, "Send opens the ticket's own page").toHaveURL(
        /\/app\/support\/[^/?]+$/,
      );
      ticketId = page.url().split("/support/")[1];
      fact("ticketId", ticketId);
      await expect(ticketPage.status, "a new ticket is Open").toHaveText(
        "Open",
      );
      await expect(
        ticketPage.thread,
        "the ticket holds the message as written",
      ).toContainText(message);
    });

    await test.step("go back to Support: the ticket is in the list", async () => {
      // The breadcrumb's Support link, above the ticket.
      await appShell.breadcrumbLink("Support").click();
      await expect(
        supportPage.ticketsList,
        "Your tickets lists the new ticket by its subject",
      ).toContainText(subject);
      await expect(
        supportPage.link(ticketId),
        "the list links to the same ticket",
      ).toHaveText(subject);
      await expect(
        supportPage.ticketsEmpty,
        "the empty note is gone",
      ).toHaveCount(0);
    });
  });

  // The customer writes, Support answers from the inbox, and the customer
  // reads the answer. Each person has their own browser.
  test("staff answer from the inbox, and the customer reads the answer on the ticket page", async ({
    page,
    browser,
    baseURL,
  }) => {
    // One of the longest UI-only tests (10.1 s on the PC): three times the
    // usual limit, so a slower GitHub runner doesn't cut it off.
    test.slow();
    expected(
      "the ticket Open in the inbox's Open filter; after the reply it is Answered, under Answered and not under Open; the customer reads the reply, Answered",
    );
    const supportPage = new SupportPage(page);
    const ticketPage = new TicketPage(page);
    const reply = "We refunded the second charge. It shows in 2 days.";

    // The customer's ticket, sent from the form.
    let ticketId = "";
    await test.step("the customer signs up and sends a ticket", async () => {
      await signUpWithForm(page, "Waiting Customer");
      await supportPage.goto();
      await supportPage.subjectInput.fill("Refund for a double charge");
      await supportPage.bodyInput.fill("Please refund the second charge.");
      await supportPage.submitButton.click();
      await expect(ticketPage.status, "the ticket opens, Open").toHaveText(
        "Open",
      );
      ticketId = page.url().split("/support/")[1];
      fact("ticketId", ticketId);
    });

    // Support, in a browser of their own.
    const staffContext = await browser.newContext({ baseURL });
    const staff = await staffContext.newPage();
    const staffSupportInboxPage = new SupportInboxPage(staff);
    const staffTicketPage = new TicketPage(staff);

    await test.step("Support signs in with the Log in form and opens the inbox", async () => {
      await signInStaffWithForm(staff);
      await staffSupportInboxPage.goto();
      await expect(
        staffSupportInboxPage.filterButton("open"),
        "the inbox starts on the Open filter",
      ).toHaveAttribute("aria-pressed", "true");
      await expect(
        staffSupportInboxPage.table,
        "the inbox lists open tickets",
      ).toBeVisible();
      await expect(
        staffSupportInboxPage.status(ticketId),
        "the customer's ticket is listed as Open",
      ).toHaveText("Open");
    });

    await test.step("Support opens the ticket and sends a reply", async () => {
      await staffSupportInboxPage.openLink(ticketId).click();
      await expect(
        staffTicketPage.replyForm,
        "staff get a reply box on a customer's ticket",
      ).toBeVisible();
      await staffTicketPage.replyInput.fill(reply);
      await staffTicketPage.replySendButton.click();
      await expect(
        staffTicketPage.status,
        "a staff reply makes the ticket Answered",
      ).toHaveText("Answered");
    });

    // A fresh inbox: Answered lists the ticket, Open no longer does.
    await test.step("Support filters the inbox: Answered has it, Open doesn't", async () => {
      await staffSupportInboxPage.goto();
      await staffSupportInboxPage.filterButton("answered").click();
      await expect(
        staffSupportInboxPage.status(ticketId),
        "the Answered filter lists the ticket as Answered",
      ).toHaveText("Answered");
      await staffSupportInboxPage.filterButton("open").click();
      await expect(
        staffSupportInboxPage.filterButton("open"),
        "the Open filter is picked",
      ).toHaveAttribute("aria-pressed", "true");
      await expect(
        staffSupportInboxPage.table.or(staffSupportInboxPage.empty),
        "the Open list has loaded",
      ).toBeVisible();
      await expect(
        staffSupportInboxPage.row(ticketId),
        "an answered ticket is no longer under Open",
      ).toHaveCount(0);
    });

    await test.step("the customer reloads the ticket and reads the answer", async () => {
      await page.reload();
      await expect(
        ticketPage.thread,
        "the customer sees Support's reply",
      ).toContainText(reply);
      await expect(
        ticketPage.status,
        "the customer sees the ticket Answered",
      ).toHaveText("Answered");
      // The reply's bubble says it came from Support.
      const bubbles = ticketPage.allMessages;
      await expect(
        bubbles,
        "two messages: the question and the reply",
      ).toHaveCount(2);
      await expect(
        bubbles.last(),
        "the reply is marked as from Support",
      ).toContainText("· Support");
      fact(
        "last message",
        await idFromTestId(bubbles.last(), "ticket-message-"),
      );
    });

    await staffContext.close();
  });

  // Back the other way: the customer answers staff, the ticket goes back to
  // the queue, and staff close it.
  test("the customer replies after staff answer, it is Open again for staff, and Mark solved shows Solved to the customer", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "staff reply: Answered; the customer replies: Open again, listed under Open; Mark solved: Solved for staff and for the customer, with no Mark solved button left",
    );
    const ticketPage = new TicketPage(page);
    let ticketId = "";
    await test.step("the customer signs up and sends a ticket", async () => {
      await signUpWithForm(page, "Talkative Customer");
      ticketId = await sendTicket(
        page,
        "Card not arrived",
        "My new card hasn't come yet.",
      );
    });

    const staffContext = await browser.newContext({ baseURL });
    const staff = await staffContext.newPage();
    const staffSupportInboxPage = new SupportInboxPage(staff);
    const staffTicketPage = new TicketPage(staff);

    await test.step("Support answers it", async () => {
      await signInStaffWithForm(staff);
      await staffTicketPage.goto(ticketId);
      await staffTicketPage.replyInput.fill("It was posted on Monday.");
      await staffTicketPage.replySendButton.click();
      await expect(
        staffTicketPage.status,
        "the staff reply makes it Answered",
      ).toHaveText("Answered");
    });

    await test.step("the customer reads the answer and replies", async () => {
      await page.reload();
      await expect(
        ticketPage.thread,
        "the customer sees the answer",
      ).toContainText("posted on Monday");
      await ticketPage.replyInput.fill("Thanks, I'll wait.");
      await ticketPage.replySendButton.click();
      await expect(
        ticketPage.status,
        "a customer reply sends it back to Open",
      ).toHaveText("Open");
    });

    await test.step("Support finds it under Open again and marks it solved", async () => {
      await staffSupportInboxPage.goto();
      await expect(
        staffSupportInboxPage.status(ticketId),
        "the inbox's Open filter lists it again",
      ).toHaveText("Open");
      await staffSupportInboxPage.openLink(ticketId).click();
      await staffTicketPage.solveButton.click();
      await expect(
        staffTicketPage.status,
        "Mark solved makes it Solved",
      ).toHaveText("Solved");
      await expect(
        staffTicketPage.solveButton,
        "a solved ticket has no Mark solved button",
      ).toHaveCount(0);
    });

    await test.step("the customer sees it Solved", async () => {
      await page.reload();
      await expect(ticketPage.status, "the customer sees Solved").toHaveText(
        "Solved",
      );
      await expect(
        ticketPage.allMessages,
        "the whole conversation: three messages",
      ).toHaveCount(3);
    });

    await staffContext.close();
  });

  // From an account's history to Support: the ticket is about that line.
  test("Report a problem on a history line opens Support about that transaction", async ({
    page,
  }) => {
    expected(
      "the first Checking line's menu, Report a problem: Support says it is about 'Opening deposit'; Send opens a ticket about the transaction 'Opening deposit'",
    );
    const bankAccountPage = new BankAccountPage(page);
    const bankPage = new BankPage(page);
    const supportPage = new SupportPage(page);
    const ticketPage = new TicketPage(page);

    await test.step("sign up with the form and open Checking's page", async () => {
      await signUpWithForm(page, "Puzzled Saver");
      const [checking] = await accountsOnPage(page);
      await bankPage.viewLink(checking.id).click();
    });

    await test.step("open the first line's menu and pick Report a problem", async () => {
      await bankAccountPage.allActionsButtons.first().click();
      await bankAccountPage.allReportMenuItems.first().click();
      await expect(
        supportPage.about,
        "the Support form names the transaction",
      ).toContainText("Opening deposit");
    });

    await test.step("write the message and send", async () => {
      await supportPage.bodyInput.fill("Where does this money come from?");
      await supportPage.submitButton.click();
      await expect(
        ticketPage.transaction,
        "the ticket is about that transaction",
      ).toContainText("Opening deposit");
      await expect(ticketPage.status, "the new ticket is Open").toHaveText(
        "Open",
      );
    });
  });
});
