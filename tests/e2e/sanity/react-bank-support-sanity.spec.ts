// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { SupportPage } from "../../../framework/pom/you/SupportPage";
import { TicketPage } from "../../../framework/pom/you/TicketPage";

// The sanity test of the Support screen (/app/support): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-support-smoke.spec.ts.

test("the Support screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: Send opens a ticket; it is listed and opens from the list",
  );
  const supportPage = new SupportPage(page);
  const ticketPage = new TicketPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Support Screen");

  await supportPage.goto();

  await test.step("Send opens a ticket", async () => {
    await supportPage.subjectInput.fill("A sanity question");
    await supportPage.bodyInput.fill("Does this button work?");
    await supportPage.submitButton.click();
    await expect(ticketPage.status, "the new ticket is Open").toHaveText(
      "Open",
    );
  });

  await test.step("the ticket is listed, and opens from the list", async () => {
    await supportPage.goto();
    await expect(supportPage.allLinks, "one ticket").toHaveCount(1);
    await supportPage.allLinks.click();
    await expect(
      ticketPage.thread,
      "the ticket, with its message",
    ).toContainText("Does this button work?");
  });
});
