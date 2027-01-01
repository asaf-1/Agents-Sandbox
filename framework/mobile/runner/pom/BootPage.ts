// The Test Runner app's first moment, before the runner has answered
// (mobile-runner/App.tsx): a spinner, and words when the answer is slow.

export class BootPage {
  get page() {
    return $("id=boot-screen");
  }
  get wakingUp() {
    return $("id=boot-waking");
  }
}
