// The app's three transfer screens, for the phone tests
// (mobile/src/screens/TransferScreens.tsx): the form, the check before
// sending, and the receipt.

export class TransferPage {
  // The form: which account it comes from, the three boxes, what is wrong,
  // and Review.
  get page() {
    return $("id=transfer-page");
  }
  from(accountId: string) {
    return $(`id=transfer-from-${accountId}`);
  }
  get to() {
    return $("id=transfer-to-number");
  }
  get amount() {
    return $("id=transfer-amount");
  }
  get memo() {
    return $("id=transfer-memo");
  }
  get problem() {
    return $("id=transfer-error");
  }
  get review() {
    return $("id=transfer-review");
  }

  // The check before sending, and Send.
  get summary() {
    return $("id=transfer-summary");
  }
  get confirm() {
    return $("id=transfer-confirm");
  }

  // The receipt: how much, where to, the account's balance after, and Done.
  get receipt() {
    return $("id=transfer-receipt");
  }
  get receiptAmount() {
    return $("id=receipt-amount");
  }
  get receiptBalance() {
    return $("id=receipt-from-balance");
  }
  get done() {
    return $("id=transfer-done");
  }

  // Types the account number and the amount, then presses Review.
  async fill(toAccountNumber: string, amount: string): Promise<void> {
    await this.to.setValue(toAccountNumber);
    await this.amount.setValue(amount);
  }

  // The check's own lines, and its Back.
  get summaryTo() {
    return $("id=summary-to");
  }
  get summaryAmount() {
    return $("id=summary-amount");
  }
  get summaryMemo() {
    return $("id=summary-memo");
  }
  get back() {
    return $("id=transfer-back");
  }

  // Why the accounts didn't load, when they didn't.
  get loadProblem() {
    return $("id=transfer-load-error");
  }
}
