// One account's screen, for the phone tests
// (mobile/src/screens/AccountScreen.tsx): its balance and its history, 20
// lines a page, with "Show older" for the next page.

export class AccountPage {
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

  // The account's number, and one history line with its amount, by the line's id.
  get number() {
    return $("id=account-number");
  }
  row(transactionId: string) {
    return $(`id=activity-row-${transactionId}`);
  }
  amount(transactionId: string) {
    return $(`id=activity-amount-${transactionId}`);
  }

  // Why the account didn't load, when it didn't.
  get problem() {
    return $("id=account-error");
  }
}
