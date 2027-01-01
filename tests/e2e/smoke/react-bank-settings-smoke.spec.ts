// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer } from "../../../framework/helpers/bank";
// What a working screen never shows: an error in the page, the console or the
// network.
import { watchBrowser } from "../../../framework/helpers/browserWatch";
// The page objects of the screens used here, shared with the other tests.
import { AppShell } from "../../../framework/pom/shell/AppShell";
import { SettingsPage } from "../../../framework/pom/you/SettingsPage";

// The smoke test of the Settings screen (/app/settings): it renders, every part is in
// its place, and nothing goes wrong on the way. Nothing is pressed here; that is
// react-bank-settings-sanity.spec.ts.

test("the Settings screen renders with every part in its place", async ({
  page,
  baseURL,
}) => {
  expected(
    "a signed-in customer: the heading 'Settings', the menu, and 7 parts of the screen visible; no error in the page, the console or the network",
  );
  const appShell = new AppShell(page);
  const settingsPage = new SettingsPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Settings Screen");

  // From here on, every error the browser sees is a problem.
  const watched = watchBrowser(page, baseURL!);

  await test.step("open the screen: its heading and the menu", async () => {
    await settingsPage.goto();
    await expect(appShell.heading, "the heading names it").toHaveText(
      "Settings",
    );
    await expect(appShell.nav, "the menu is there").toBeVisible();
  });

  await test.step("every part is in its place", async () => {
    await expect(settingsPage.form, "the form").toBeVisible();
    await expect(settingsPage.preview, "the preview").toBeVisible();
    await expect(settingsPage.currencySelect, "the currency").toBeVisible();
    await expect(settingsPage.localeSelect, "the number format").toBeVisible();
    await expect(
      settingsPage.emailAlertsCheckbox,
      "email alerts",
    ).toBeVisible();
    await expect(
      settingsPage.statementEmailsCheckbox,
      "statement emails",
    ).toBeVisible();
    await expect(settingsPage.saveButton, "Save").toBeVisible();
  });

  expect(watched.problems(), "nothing went wrong on the way").toEqual([]);
});
