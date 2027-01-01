// One question's screen in the app, for the phone tests (TicketScreen in
// mobile/src/screens/SupportScreens.tsx).

export class TicketPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=ticket-page");
  }
  get problem() {
    return $("id=ticket-error");
  }

  // Where it stands, the reply box, what is wrong, Send reply, and what shows once
  // staff marked it solved.
  get status() {
    return $("id=ticket-status");
  }
  get reply() {
    return $("id=ticket-reply");
  }
  get replyProblem() {
    return $("id=ticket-reply-error");
  }
  get send() {
    return $("id=ticket-send");
  }
  get solved() {
    return $("id=ticket-solved");
  }

  // Every message in it, whatever its id.
  get allMessages() {
    return $$(
      'android=new UiSelector().resourceIdMatches("ticket-message-.*")',
    );
  }
}
