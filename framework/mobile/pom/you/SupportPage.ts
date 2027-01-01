// The app's Support screen, for the phone tests (SupportScreen in
// mobile/src/screens/SupportScreens.tsx).

export class SupportPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=support-page");
  }
  get problem() {
    return $("id=support-error");
  }

  // The questions asked: none yet, or one line.
  get empty() {
    return $("id=support-empty");
  }
  row(ticketId: string) {
    return $(`id=ticket-row-${ticketId}`);
  }

  // A new question: its two boxes, what is wrong, and the button.
  get subject() {
    return $("id=support-subject");
  }
  get body() {
    return $("id=support-body");
  }
  get formProblem() {
    return $("id=support-form-error");
  }
  get submit() {
    return $("id=support-submit");
  }
}
