// The app's Pay tab, for the phone tests (PayHomeScreen in
// mobile/src/screens/PayScreens.tsx): its three lines.

export class PayHomePage {
  // The whole screen, and its lines: send money, pay a bill, money requests.
  get page() {
    return $("id=pay-page");
  }
  get transfer() {
    return $("id=pay-transfer");
  }
  get bills() {
    return $("id=pay-bills");
  }
  get requests() {
    return $("id=pay-requests");
  }
}
