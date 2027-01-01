// The app's Insights screen, for the phone tests
// (mobile/src/screens/InsightsScreen.tsx): where this month's money went.

export class InsightsPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=insights-page");
  }
  get problem() {
    return $("id=insights-error");
  }

  // Every account, or one.
  get everyAccount() {
    return $("id=insights-account-all");
  }
  account(accountId: string) {
    return $(`id=insights-account-${accountId}`);
  }

  // What was spent, and one kind of spending (bills, cards, shop…).
  get total() {
    return $("id=insights-total");
  }
  type(type: string) {
    return $(`id=insights-type-${type}`);
  }

  // Money in, out and left over, and one kind against last month.
  get moneyIn() {
    return $("id=insights-in");
  }
  get moneyOut() {
    return $("id=insights-out");
  }
  get leftOver() {
    return $("id=insights-net");
  }
  change(type: string) {
    return $(`id=insights-change-${type}`);
  }

  // The payees' part, with none this month.
  get noPayees() {
    return $("id=insights-payees-empty");
  }
}
