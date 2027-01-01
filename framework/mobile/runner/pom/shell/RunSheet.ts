// The "Run this?" sheet, which every run starts from, on any screen
// (mobile-runner/src/components/sheets.tsx).

export class RunSheet {
  get page() {
    return $("id=run-confirm");
  }
  get title() {
    return $("id=sheet-title");
  }

  // The facts: how many tests, where, in which browser, on how many machines, and
  // for how long.
  get tests() {
    return $("id=run-confirm-tests");
  }
  get where() {
    return $("id=run-confirm-where");
  }
  get browser() {
    return $("id=run-confirm-browser");
  }
  get machines() {
    return $("id=run-confirm-shards");
  }
  get estimate() {
    return $("id=run-confirm-estimate");
  }

  // The reason, a refusal, and the two answers.
  get reason() {
    return $("id=run-confirm-reason");
  }
  get problem() {
    return $("id=run-confirm-error");
  }
  get notNow() {
    return $("id=run-confirm-cancel");
  }
  get start() {
    return $("id=run-confirm-start");
  }
}
