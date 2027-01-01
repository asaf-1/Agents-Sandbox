// The app's More tab, for the phone tests (mobile/src/screens/MoreScreen.tsx):
// one line for every screen that isn't a tab of its own.

export class MorePage {
  // The whole screen, and one line by its name (profile, loans, edit-profile…).
  get page() {
    return $("id=more-page");
  }
  line(name: string) {
    return $(`id=more-${name}`);
  }
}
