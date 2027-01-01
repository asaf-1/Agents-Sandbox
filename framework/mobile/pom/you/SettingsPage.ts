// The app's Settings screen, for the phone tests (SettingsScreen in
// mobile/src/screens/YouScreens.tsx).

export class SettingsPage {
  // The whole screen, one currency (EUR), one number style (de-DE), and an example
  // of both.
  get page() {
    return $("id=settings-page");
  }
  currency(currency: string) {
    return $(`id=settings-currency-${currency}`);
  }
  locale(locale: string) {
    return $(`id=settings-locale-${locale}`);
  }
  get example() {
    return $("id=settings-example");
  }

  // The two email switches.
  get emailAlerts() {
    return $("id=settings-email-alerts");
  }
  get statements() {
    return $("id=settings-statements");
  }

  // Save, what is wrong, and what the app says once saved.
  get save() {
    return $("id=settings-save");
  }
  get problem() {
    return $("id=settings-error");
  }
  get saved() {
    return $("id=settings-saved");
  }
}
