// The app's Home tab, for the phone tests (mobile/src/screens/HomeScreen.tsx).

export class HomePage {
  // The whole screen, the greeting ("Hi, <first name>"), the bell, and the
  // total of every account.
  get page() {
    return $("id=home-page");
  }
  get greeting() {
    return $("id=home-greeting");
  }
  get notifications() {
    return $("id=home-notifications");
  }
  // The red count on the bell (only there while something is unread).
  get unread() {
    return $("id=home-unread");
  }
  get total() {
    return $("id=bank-total");
  }

  // One account's line and its balance, by the account's id.
  account(id: string) {
    return $(`id=bank-account-${id}`);
  }
  balance(id: string) {
    return $(`id=account-balance-${id}`);
  }

  // One line of the latest activity, by the bank's transaction id.
  activityRow(transactionId: string) {
    return $(`id=activity-row-${transactionId}`);
  }

  // Why the accounts didn't load, when they didn't.
  get problem() {
    return $("id=bank-error");
  }
}
