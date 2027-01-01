// The app's Loans screen, for the phone tests
// (mobile/src/screens/LoansScreen.tsx): what a loan costs, asking for one, and
// the customer's loans.

export class LoansPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=loans-page");
  }
  get problem() {
    return $("id=loans-error");
  }

  // The loan being shaped: how much, and over how many months.
  get amount() {
    return $("id=loan-amount");
  }
  term(months: string) {
    return $(`id=loan-term-${months}`);
  }

  // What it would cost, and the line that shows or hides the monthly schedule.
  get monthly() {
    return $("id=quote-monthly");
  }
  get apr() {
    return $("id=quote-apr");
  }
  get interest() {
    return $("id=quote-interest");
  }
  get total() {
    return $("id=quote-total");
  }
  get schedule() {
    return $("id=quote-toggle-schedule");
  }

  // Into which account, what for, what is wrong, what was sent, and the button.
  into(accountId: string) {
    return $(`id=loan-account-${accountId}`);
  }
  get purpose() {
    return $("id=loan-purpose");
  }
  get formProblem() {
    return $("id=loan-error");
  }
  get sent() {
    return $("id=loan-sent");
  }
  get submit() {
    return $("id=loan-submit");
  }

  // The customer's loans: none yet, or one line.
  get none() {
    return $("id=loans-empty");
  }
  row(loanId: string) {
    return $(`id=loan-row-${loanId}`);
  }
}
