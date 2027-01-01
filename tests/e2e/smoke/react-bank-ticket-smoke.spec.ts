// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, openTicket } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { TicketPage } from "../../../framework/pom/you/TicketPage";

// The smoke test of the Support ticket screen (/app/support/:id): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-ticket-sanity.spec.ts.

test("the Support ticket screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'A ticket to read', the menu, and 5 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const ticketPage = new TicketPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Ticket Screen");
  const ticket = await openTicket(page.request, "A ticket to read");

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await ticketPage.goto(ticket.id);
    await expect(appShell.heading, "the heading names it").toHaveText(
      "A ticket to read",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(ticketPage.status, "its status").toBeVisible();
    await expect(ticketPage.thread, "the messages").toBeVisible();
    await expect(ticketPage.replyForm, "the reply form").toBeVisible();
    await expect(ticketPage.replyInput, "the reply").toBeVisible();
    await expect(ticketPage.replySendButton, "Send reply").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
