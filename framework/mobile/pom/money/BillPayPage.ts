// The app's three bill screens, for the phone tests
// (mobile/src/screens/PayScreens.tsx): Pay a bill (pay now, payees, scheduled
// and recent payments), the check before paying, and the receipt.

export class BillPayPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=bills-page");
  }
  get problem() {
    return $("id=bills-error");
  }

  // Pay now: from which account, to which payee, the two boxes, what is wrong,
  // and Review. With no payee yet, a note asks for one.
  get needsPayee() {
    return $("id=pay-needs-payee");
  }
  from(accountId: string) {
    return $(`id=pay-from-${accountId}`);
  }
  payee(payeeId: string) {
    return $(`id=pay-payee-${payeeId}`);
  }
  get amount() {
    return $("id=pay-amount");
  }
  get memo() {
    return $("id=pay-memo");
  }
  get payProblem() {
    return $("id=pay-error");
  }
  get review() {
    return $("id=pay-review");
  }

  // Payees: one payee's line and its Delete, and the form for a new one.
  payeeRow(payeeId: string) {
    return $(`id=payee-row-${payeeId}`);
  }
  deletePayee(payeeId: string) {
    return $(`id=payee-delete-${payeeId}`);
  }
  get payeeName() {
    return $("id=payee-name");
  }
  get payeeReference() {
    return $("id=payee-reference");
  }
  get payeeProblem() {
    return $("id=payee-error");
  }
  get addPayee() {
    return $("id=payee-add");
  }

  // Scheduled payments: none yet, one line and its Cancel, and the way to a
  // new one.
  get nothingScheduled() {
    return $("id=sched-empty");
  }
  scheduledRow(paymentId: string) {
    return $(`id=sched-row-${paymentId}`);
  }
  cancelScheduled(paymentId: string) {
    return $(`id=sched-cancel-${paymentId}`);
  }
  get schedule() {
    return $("id=sched-new");
  }

  // Recent payments: none yet, or one line.
  get noPayments() {
    return $("id=payments-empty");
  }
  paymentRow(paymentId: string) {
    return $(`id=payment-row-${paymentId}`);
  }

  // The check before paying: its amount, Pay and Back.
  get summary() {
    return $("id=pay-summary");
  }
  get summaryAmount() {
    return $("id=pay-summary-amount");
  }
  get confirm() {
    return $("id=pay-confirm");
  }
  get back() {
    return $("id=pay-back");
  }

  // The receipt: how much, the account's balance after, and Done.
  get receipt() {
    return $("id=pay-receipt");
  }
  get receiptAmount() {
    return $("id=pay-receipt-amount");
  }
  get receiptBalance() {
    return $("id=pay-receipt-balance");
  }
  get done() {
    return $("id=pay-again");
  }
}
