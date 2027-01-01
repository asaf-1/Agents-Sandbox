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
  sendTicket,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
import { SupportPage } from "../../../../framework/pom/you/SupportPage";
import { TicketPage } from "../../../../framework/pom/you/TicketPage";

// The refusals of react-bank-support-form.spec.ts: one type of test per file.

// The Support form, the customer's ticket list, and the staff inbox, used only
// through the page (md/plans/ui-only-tests-plan.md, Parts A2 and A12), in
// every direction: customer to staff and back, a report from an account's
// history, and someone else's ticket. Every customer signs up with the form,
// staff sign in with the Log in form, and every check reads the screen: no
// test here calls the API.

test.describe("Support form (UI only)", { tag: "@ui-only" }, () => {
  // Sending the form empty: the bank names both fields, and no ticket opens.
  test("the Support form names a missing subject and a missing message", async ({
    page,
  }) => {
    expected(
      "an empty Send: the subject and message rules under their fields; still on Support with no tickets",
    );
    const supportPage = new SupportPage(page);

    await test.step("sign up with the form and open Support", async () => {
      await signUpWithForm(page, "Blank Ticket");
      await supportPage.goto();
      await expect(
        supportPage.ticketsEmpty,
        "no tickets before sending",
      ).toBeVisible();
    });

    await test.step("press Send to support with both fields empty", async () => {
      await supportPage.submitButton.click();
    });

    await test.step("read the errors under the fields", async () => {
      await expect(
        supportPage.subjectError,
        "the subject's rule is named under the subject",
      ).toHaveText("Write a subject of 3 to 120 characters.");
      await expect(
        supportPage.bodyError,
        "the message's rule is named under the message",
      ).toHaveText("Write a message of 3 to 2,000 characters.");
      await expect(page, "the page stays on Support").toHaveURL(
        /\/app\/support$/,
      );
      await expect(
        supportPage.ticketsEmpty,
        "no ticket was opened",
      ).toBeVisible();
      fact("refused", "empty subject, empty message");
    });
  });

  // A ticket is only its customer's (and staff's): anyone else gets "no such
  // ticket".
  test("another customer's ticket address says there's no such ticket", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "the owner's ticket opens for them; the same address for another customer: 'There's no such ticket.', no conversation and no reply box",
    );
    const ticketPage = new TicketPage(page);
    const ownerContext = await browser.newContext({ baseURL });
    const owner = await ownerContext.newPage();

    let ticketId = "";
    await test.step("the owner signs up and sends a ticket", async () => {
      await signUpWithForm(owner, "Private Writer");
      ticketId = await sendTicket(owner, "Private matter", "Only for staff.");
    });

    await test.step("another customer signs up and opens the same address", async () => {
      await signUpWithForm(page, "Curious Reader");
      await ticketPage.goto(ticketId);
      await expect(
        ticketPage.notFound,
        "the page says the ticket doesn't exist for them",
      ).toContainText("There's no such ticket.");
      await expect(ticketPage.thread, "no conversation is shown").toHaveCount(
        0,
      );
      await expect(ticketPage.replyForm, "no reply box").toHaveCount(0);
    });

    await ownerContext.close();
  });
});
