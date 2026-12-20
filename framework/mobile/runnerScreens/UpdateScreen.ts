// The runner app's "Update required" screen: shown instead of everything else
// when the runner refuses the app as too old (426 APP_TOO_OLD). Each part is
// found by the testID the app gives it
// (mobile-runner/src/screens/UpdateScreen.tsx).

export class UpdateScreen {
  // The whole screen, and its parts.
  get page() {
    return $("id=update-screen");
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
