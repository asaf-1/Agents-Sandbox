// The five tabs at the bottom of the app, and the More tab's lines, for the
// phone tests (mobile/App.tsx, mobile/src/screens/MoreScreen.tsx).

export class Tabs {
  // Each tab's button, by the testID the app gives it.
  get home() {
    return $("id=tab-home");
  }
  get pay() {
    return $("id=tab-pay");
  }
  get cards() {
    return $("id=tab-cards");
  }
  get practice() {
    return $("id=tab-practice");
  }
  get more() {
    return $("id=tab-more");
  }

  // One line of the More tab (more-profile, more-settings, …).
  moreLine(name: string) {
    return $(`id=more-${name}`);
  }

  // Open a page from the More tab: the tab, then its line.
  async openMore(name: string): Promise<void> {
    await this.more.click();
    await this.moreLine(name).click();
  }
}
