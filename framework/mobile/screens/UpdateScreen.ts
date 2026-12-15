// The app's "Update required" screen, for the phone tests: shown over
// everything when the bank refuses the app as too old (426 APP_TOO_OLD). Each
// part is found by the testID the app gives it
// (mobile/src/screens/UpdateScreen.tsx).

export class UpdateScreen {
  // The whole screen, and its parts.
  get page() {
    return $("id=update-page");
  }
  get appVersion() {
    return $("id=update-app-version");
  }
  get requiredVersion() {
    return $("id=update-required-version");
  }
  get checkAgain() {
    return $("id=update-check-again");
  }
}
