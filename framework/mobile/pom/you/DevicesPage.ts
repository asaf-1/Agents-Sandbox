// The app's Devices screen, for the phone tests (DevicesScreen in
// mobile/src/screens/YouScreens.tsx): where the customer is signed in.

export class DevicesPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=devices-page");
  }
  get problem() {
    return $("id=devices-error");
  }

  // One place, and its Sign out, by the session's id.
  session(sessionId: string) {
    return $(`id=session-${sessionId}`);
  }
  end(sessionId: string) {
    return $(`id=session-end-${sessionId}`);
  }

  // Sign out everywhere else, and what the app says then.
  get endOthers() {
    return $("id=devices-end-others");
  }
  get ended() {
    return $("id=devices-ended");
  }

  // Every place on the list, whatever its id.
  get allSessions() {
    return $$(
      'android=new UiSelector().resourceIdMatches("session-[0-9a-f]{8}-.*")',
    );
  }
}
