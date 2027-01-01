// The app's Notifications screen, for the phone tests
// (mobile/src/screens/NotificationsScreen.tsx).

export class NotificationsPage {
  // The whole screen, and "Mark all as read".
  get page() {
    return $("id=notifications-page");
  }
  get markAll() {
    return $("id=notifications-mark-all");
  }

  // One notification, and its dot while it is unread, by its id.
  row(notificationId: string) {
    return $(`id=notification-${notificationId}`);
  }
  unreadDot(notificationId: string) {
    return $(`id=notification-unread-${notificationId}`);
  }

  // Why the list didn't load, when it didn't.
  get problem() {
    return $("id=notifications-error");
  }
}
