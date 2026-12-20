// The runner app's six tabs, what every screen has (its title, Back, the round
// arrow, the message line), and a few parts of the tabs' own screens, by the
// testIDs the app gives them (mobile-runner/App.tsx and src/).

// The tabs, in their order on the bar.
export const TAB_NAMES = [
  "dashboard",
  "run",
  "history",
  "reports",
  "triage",
  "settings",
] as const;
export type TabName = (typeof TAB_NAMES)[number];

export class RunnerTabs {
  // A tab's button, and the screen it opens.
  tab(name: TabName) {
    return $(`id=tab-${name}`);
  }
  panel(name: TabName) {
    return $(`id=panel-${name}`);
  }

  // Opens a tab and waits for its screen.
  async open(name: TabName): Promise<void> {
    await this.tab(name).click();
    await this.panel(name).waitForDisplayed();
  }

  // The round Back at the top left, the round arrow that loads again, and the
  // message line.
  get back() {
    return $("id=header-back");
  }
  get refresh() {
    return $("id=header-refresh");
  }
  get toast() {
    return $("id=toast");
  }

  // The Dashboard's first number: how many runs there are.
  get dashboardRuns() {
    return $("id=tile-total-value");
  }

  // Settings: the role of who is signed in, and the Users line (administrators
  // only).
  get role() {
    return $("id=session-role");
  }
  get users() {
    return $("id=settings-users");
  }
}
