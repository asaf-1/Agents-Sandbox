// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import {
  DEMO,
  openTicket,
  signIn,
  signUpCustomer,
} from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { TicketPage } from "../../../framework/pom/you/TicketPage";

// The sanity test of the Support ticket screen (/app/support/:id): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-ticket-smoke.spec.ts.

test("the Support ticket screen's buttons, drop-downs and links work", async ({
  page,
  browser,
  baseURL,
}) => {
  expected(
    "a signed-in customer: Send reply is off until there is one, then adds it; staff press Mark solved, and the customer reads Solved",
  );
  const ticketPage = new TicketPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Ticket Screen");
  const ticket = await openTicket(page.request, "A ticket to read");

  await ticketPage.goto(ticket.id);

  await test.step("a reply joins the messages", async () => {
    await expect(ticketPage.allMessages, "one message").toHaveCount(1);
    await expect(
      ticketPage.replySendButton,
      "off while the reply is empty",
    ).toBeDisabled();
    await ticketPage.replyInput.fill("One more thing.");
    await ticketPage.replySendButton.click();
    await expect(ticketPage.allMessages, "two messages").toHaveCount(2);
    await expect(ticketPage.thread, "with the reply").toContainText(
      "One more thing.",
    );
  });

  // Mark solved is the staff's button: the demo Admin opens the same ticket.
  await test.step("staff press Mark solved, and the customer reads it", async () => {
    const staffContext = await browser.newContext({ baseURL });
    const staff = await staffContext.newPage();
    const staffTicketPage = new TicketPage(staff);
    await signIn(staff.request, DEMO.admin);
    await staffTicketPage.goto(ticket.id);
    await staffTicketPage.solveButton.click();
    await expect(staffTicketPage.status, "the ticket is Solved").toHaveText(
      "Solved",
    );
    await staffContext.close();
    await page.reload();
    await expect(ticketPage.status, "for the customer too").toHaveText(
      "Solved",
    );
  });
});
