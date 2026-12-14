// One account's screen, for the phone tests
// (mobile/src/screens/AccountScreen.tsx): its balance and its history, 20
// lines a page, with "Show older" for the next page.

export class AccountScreen {
  // The whole screen, the balance, "n of m shown" and Show older.
  get page() {
    return $("id=account-page");
  }
  get balance() {
    return $("id=account-balance");
  }
  get count() {
    return $("id=history-count");
  }
  get showOlder() {
    return $("id=history-next");
  }

  // One history line's amount, by the line's id (the bank's transaction id).
  amountTestID(transactionId: string): string {
    return `activity-amount-${transactionId}`;
  }
}
