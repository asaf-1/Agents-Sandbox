// A run's console output in the Test Runner app, one job at a time
// (mobile-runner/src/screens/LogScreen.tsx).

// The drop-down.
import { Dropdown } from "./shell/Dropdown";

export class LogPage {
  // The screen, and the output on it.
  get page() {
    return $("id=panel-log");
  }
  get text() {
    return $("id=log-text");
  }

  // The job shown, the last line of its output, and the End button.
  readonly job = new Dropdown("log-job");
  get lastLine() {
    return $("id=log-last-line");
  }
  // The line of the output on the screen that has these words.
  lineWith(words: string) {
    return $(`android=new UiSelector().textContains(${JSON.stringify(words)})`);
  }
  get end() {
    return $("id=log-end");
  }

  // The search through it: its box, the x that empties it, "1/5", and the next
  // match.
  get search() {
    return $("id=log-find");
  }
  get emptySearch() {
    return $("id=log-find-clear");
  }
  get found() {
    return $("id=log-found");
  }
  get next() {
    return $("id=log-next");
  }
}
