// The app's Notifications screen, for the phone tests
// (mobile/src/screens/NotificationsScreen.tsx).

export class NotificationsScreen {
  // The whole screen, and "Mark all as read".
  get page() {
    return $("id=notifications-page");
  }
  get markAll() {
    return $("id=notifications-mark-all");
  }
}
