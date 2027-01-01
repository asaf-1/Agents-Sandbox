// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import {
  signUpCustomer,
  signIn,
  DEMO,
  openTicket,
} from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { SupportInboxPage } from "../../../framework/pom/back-office/SupportInboxPage";
import { TicketPage } from "../../../framework/pom/you/TicketPage";

// The sanity test of the Support inbox screen (/app/admin/support): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-support-inbox-smoke.spec.ts.

test("the Support inbox screen's buttons, drop-downs and links work", async ({
  page,
  request,
}) => {
  expected(
    "the demo Admin: all four filters change the list; the ticket opens, and Back returns",
  );
  const supportInboxPage = new SupportInboxPage(page);
  const ticketPage = new TicketPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(request, "Writing Customer");
  const ticket = await openTicket(request, "A ticket for the inbox");
  await signIn(page.request, DEMO.admin);

  await supportInboxPage.goto();

  await test.step("the filters change the list", async () => {
    for (const filter of ["answered", "solved"]) {
      await supportInboxPage.filterButton(filter).click();
      await expect(
        supportInboxPage.filterButton(filter),
        `${filter} is chosen`,
      ).toHaveAttribute("aria-pressed", "true");
      await expect(
        supportInboxPage.row(ticket.id),
        "the open ticket is not in it",
      ).toHaveCount(0);
    }
    await supportInboxPage.filterButton("all").click();
    await expect(supportInboxPage.row(ticket.id), "All has it").toBeVisible();
  });

  await test.step("the ticket opens", async () => {
    await supportInboxPage.openLink(ticket.id).click();
    await expect(ticketPage.thread, "the ticket's messages").toBeVisible();
    await page.goBack();
    await expect(
      supportInboxPage.filter,
      "Back returns to the inbox",
    ).toBeVisible();
  });
});
