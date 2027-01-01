// The app's Practice tab, for the phone tests
// (mobile/src/screens/PracticeScreen.tsx): the planted bugs, on or off for this
// phone only.

export class PracticePage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=practice-page");
  }
  get problem() {
    return $("id=practice-error");
  }

  // How many are on, which list shows (all, on), and Turn all off.
  get count() {
    return $("id=practice-count");
  }
  filter(list: string) {
    return $(`id=practice-filter-${list}`);
  }
  get allOff() {
    return $("id=practice-all-off");
  }
  get noneOn() {
    return $("id=practice-none-on");
  }

  // One bug: its line, its switch, and its hint once the line is pressed.
  bug(flag: string) {
    return $(`id=practice-bug-${flag}`);
  }
  toggle(flag: string) {
    return $(`id=practice-toggle-${flag}`);
  }
  hint(flag: string) {
    return $(`id=practice-hint-${flag}`);
  }
}
