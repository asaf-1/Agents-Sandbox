// The app's Money requests screen, for the phone tests (RequestsScreen in
// mobile/src/screens/PayScreens.tsx): asked of the customer, asked by them, and
// the form to ask.

export class RequestsPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=requests-page");
  }
  get problem() {
    return $("id=requests-error");
  }

  // Asked of the customer: none, or one with its Pay and Decline.
  get noIncoming() {
    return $("id=incoming-empty");
  }
  incomingRow(requestId: string) {
    return $(`id=incoming-row-${requestId}`);
  }
  pay(requestId: string) {
    return $(`id=request-pay-${requestId}`);
  }
  decline(requestId: string) {
    return $(`id=request-decline-${requestId}`);
  }

  // Asked by the customer: none, or one with its Cancel.
  get noOutgoing() {
    return $("id=outgoing-empty");
  }
  outgoingRow(requestId: string) {
    return $(`id=outgoing-row-${requestId}`);
  }
  cancel(requestId: string) {
    return $(`id=request-cancel-${requestId}`);
  }

  // Asking for money: paid into which account, the three boxes, what is wrong,
  // what was sent, and Ask.
  into(accountId: string) {
    return $(`id=request-into-${accountId}`);
  }
  get from() {
    return $("id=request-from");
  }
  get amount() {
    return $("id=request-amount");
  }
  get memo() {
    return $("id=request-memo");
  }
  get formProblem() {
    return $("id=request-error");
  }
  get sent() {
    return $("id=request-sent");
  }
  get submit() {
    return $("id=request-submit");
  }
}
