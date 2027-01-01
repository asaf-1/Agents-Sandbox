// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer, buyCoin } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { NotificationBell } from "../../../framework/pom/shell/NotificationBell";
import { NotificationsPage } from "../../../framework/pom/you/NotificationsPage";
import { PortfolioPage } from "../../../framework/pom/exchange/PortfolioPage";

// The sanity test of the Notifications screen (/app/notifications): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-notifications-smoke.spec.ts.

test("the Notifications screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: the bell opens and leads here; Mark all read clears the count; the notification opens Portfolio",
  );
  const notificationBell = new NotificationBell(page);
  const notificationsPage = new NotificationsPage(page);
  const portfolioPage = new PortfolioPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Notified Screen");
  await buyCoin(page.request);

  await notificationsPage.goto();

  await test.step("the bell opens its list, and See all leads here", async () => {
    await notificationBell.bellButton.click();
    await expect(notificationBell.menu, "the bell's list opens").toBeVisible();
    await notificationBell.seeAllMenuItem.click();
    await expect(notificationsPage.unread, "one is unread").toHaveText(
      "1 unread.",
    );
  });

  await test.step("Mark all read clears the count", async () => {
    await notificationsPage.markAllButton.click();
    await expect(notificationsPage.unread, "nothing is unread").toHaveText(
      "0 unread.",
    );
    await expect(
      notificationsPage.markAllButton,
      "the button is off",
    ).toBeDisabled();
    await expect(
      notificationBell.count,
      "and the bell has no count",
    ).toHaveCount(0);
  });

  await test.step("a notification opens what it is about", async () => {
    await notificationsPage.allNotificationButtons.first().click();
    await expect(
      portfolioPage.root,
      "a bought coin leads to Portfolio",
    ).toBeVisible();
  });
});
