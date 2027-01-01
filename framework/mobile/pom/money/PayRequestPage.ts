// The app's Pay a request screen, for the phone tests (PayRequestScreen in
// mobile/src/screens/PayScreens.tsx).

export class PayRequestPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=request-pay-dialog");
  }
  get problem() {
    return $("id=request-pay-load-error");
  }

  // From which account, Pay, and Cancel.
  from(accountId: string) {
    return $(`id=request-pay-from-${accountId}`);
  }
  get confirm() {
    return $("id=request-pay-confirm");
  }
  get cancel() {
    return $("id=request-pay-cancel");
  }

  // Once paid: how much, the account's balance after, and Done.
  get paidAmount() {
    return $("id=request-paid-amount");
  }
  get paidBalance() {
    return $("id=request-paid-balance");
  }
  get done() {
    return $("id=request-paid-done");
  }
}
