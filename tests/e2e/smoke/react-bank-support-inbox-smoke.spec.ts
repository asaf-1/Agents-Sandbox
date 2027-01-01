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
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { SupportInboxPage } from "../../../framework/pom/back-office/SupportInboxPage";

// The smoke test of the Support inbox screen (/app/admin/support): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-support-inbox-sanity.spec.ts.

test("the Support inbox screen renders with every part in its place", async ({
  page,
  baseURL,
  request,
}) => {
  expected(
    "the demo Admin: the heading 'Support inbox', the menu, and 8 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const supportInboxPage = new SupportInboxPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(request, "Writing Customer");
  const ticket = await openTicket(request, "A ticket for the inbox");
  await signIn(page.request, DEMO.admin);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await supportInboxPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Support inbox",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(supportInboxPage.filter, "the filter").toBeVisible();
    await expect(supportInboxPage.filterButton("open"), "Open").toBeVisible();
    await expect(supportInboxPage.filterButton("all"), "All").toBeVisible();
    await expect(
      supportInboxPage.filterButton("answered"),
      "Answered",
    ).toBeVisible();
    await expect(
      supportInboxPage.filterButton("solved"),
      "Solved",
    ).toBeVisible();
    await expect(supportInboxPage.table, "the tickets").toBeVisible();
    await expect(
      supportInboxPage.row(ticket.id),
      "the new ticket",
    ).toBeVisible();
    await expect(
      supportInboxPage.status(ticket.id),
      "its status",
    ).toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
