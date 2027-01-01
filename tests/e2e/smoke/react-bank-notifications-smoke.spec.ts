// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, buyCoin } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { NotificationBell } from "../../../framework/pom/shell/NotificationBell";
import { NotificationsPage } from "../../../framework/pom/you/NotificationsPage";

// The smoke test of the Notifications screen (/app/notifications): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-notifications-sanity.spec.ts.

test("the Notifications screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Notifications', the menu, and 6 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const notificationBell = new NotificationBell(page);
  const notificationsPage = new NotificationsPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Notified Screen");
  await buyCoin(page.request);

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await notificationsPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Notifications",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(notificationsPage.unread, "how many are unread").toBeVisible();
    await expect(
      notificationsPage.markAllButton,
      "Mark all read",
    ).toBeVisible();
    await expect(notificationsPage.list, "the notifications").toBeVisible();
    await expect(
      notificationsPage.allNotificationButtons.first(),
      "the first one",
    ).toBeVisible();
    await expect(notificationBell.bellButton, "the bell").toBeVisible();
    await expect(notificationBell.count, "the bell's count").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
