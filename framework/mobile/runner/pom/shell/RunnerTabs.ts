// What is around every screen of the Test Runner app: the six tabs, the title,
// Back, the round arrow that loads again, the message line, the line that shows
// what is running, and a sheet's own title and X (mobile-runner/App.tsx and
// src/components/), by the testIDs the app gives them.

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
  // A tab's button, its icon as it is drawn, the name under it, and the screen it
  // opens.
  tab(name: TabName) {
    return $(`id=tab-${name}`);
  }
  icon(name: TabName) {
    return $(`//*[@resource-id="tab-${name}"]//com.horcrux.svg.SvgView`);
  }
  nameOf(name: TabName) {
    return this.tab(name).$("android.widget.TextView");
  }
  panel(name: TabName) {
    return $(`id=panel-${name}`);
  }

  // Opens a tab and waits for its screen.
  async open(name: TabName): Promise<void> {
    await this.tab(name).click();
    await this.panel(name).waitForDisplayed();
  }

  // The title at the top, the round Back at the top left, the round arrow that
  // loads again, and the message line.
  get title() {
    return $("id=header-title");
  }
  get back() {
    return $("id=header-back");
  }
  get refresh() {
    return $("id=header-refresh");
  }
  get toast() {
    return $("id=toast");
  }

  // The line over the tabs while something runs.
  get running() {
    return $("id=live-runs");
  }

  // Any open sheet: its title, and its X.
  get sheetTitle() {
    return $("id=sheet-title");
  }
  get sheetClose() {
    return $("id=sheet-close");
  }
}
