// The app's Practice progress screen, for the phone tests (ProgressScreen in
// mobile/src/screens/YouScreens.tsx): the planted bugs the customer
// found.

export class ProgressPage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=progress-page");
  }
  get problem() {
    return $("id=progress-error");
  }

  // How many are found, which list shows (todo, found, all), and an empty list.
  get count() {
    return $("id=progress-count");
  }
  tab(list: string) {
    return $(`id=progress-tab-${list}`);
  }
  get empty() {
    return $("id=progress-empty");
  }

  // One bug: its line, its mark, and its hint once the line is pressed.
  row(flag: string) {
    return $(`id=progress-row-${flag}`);
  }
  mark(flag: string) {
    return $(`id=progress-mark-${flag}`);
  }
  hint(flag: string) {
    return $(`id=progress-hint-${flag}`);
  }

  // Start over, which takes every mark off.
  get startOver() {
    return $("id=progress-start-over");
  }
}
