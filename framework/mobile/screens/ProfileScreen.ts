// The app's Profile tab, for the phone tests
// (mobile/src/screens/ProfileScreen.tsx).

export class ProfileScreen {
  // The whole screen, who is signed in, the Alerts switch, and Sign out.
  get page() {
    return $("id=profile-page");
  }
  get name() {
    return $("id=profile-name");
  }
  get email() {
    return $("id=profile-email");
  }
  get alerts() {
    return $("id=profile-alerts");
  }
  get signOut() {
    return $("id=profile-signout");
  }
}
