// The app's Schedule a payment screen, for the phone tests (ScheduleScreen in
// mobile/src/screens/PayScreens.tsx).

export class SchedulePage {
  // The whole screen, and why it didn't load, when it didn't.
  get page() {
    return $("id=sched-form");
  }
  get problem() {
    return $("id=sched-load-error");
  }

  // From which account, to which payee, and the three boxes.
  from(accountId: string) {
    return $(`id=sched-from-${accountId}`);
  }
  payee(payeeId: string) {
    return $(`id=sched-payee-${payeeId}`);
  }
  get amount() {
    return $("id=sched-amount");
  }
  get date() {
    return $("id=sched-date");
  }
  get memo() {
    return $("id=sched-memo");
  }

  // How often (once, weekly, monthly), what is wrong, and Schedule it.
  repeat(kind: string) {
    return $(`id=sched-repeat-${kind}`);
  }
  get formProblem() {
    return $("id=sched-error");
  }
  get submit() {
    return $("id=sched-add");
  }
}
