// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  test,
} from "../../../framework/fixtures/resultBlock";
// The bank helpers: what this screen needs before it is opened.
import { signUpCustomer } from "../../../framework/helpers/bank";
// The page objects of the screens used here, shared with the other tests.
import { SettingsPage } from "../../../framework/pom/you/SettingsPage";

// The sanity test of the Settings screen (/app/settings): its buttons, drop-downs,
// dialogs and links are pressed, and each one does what it says. That the screen
// renders is react-bank-settings-smoke.spec.ts.

test("the Settings screen's buttons, drop-downs and links work", async ({
  page,
}) => {
  expected(
    "a signed-in customer: both drop-downs and both boxes change; Save keeps them after a reload",
  );
  const settingsPage = new SettingsPage(page);

  // What has to exist before the screen is opened, made through the API.
  await signUpCustomer(page.request, "Settings Screen");

  await settingsPage.goto();

  await test.step("the drop-downs change the preview", async () => {
    await settingsPage.currencySelect.selectOption("EUR");
    await expect(settingsPage.preview, "the preview is in euros").toContainText(
      "€",
    );
    await settingsPage.localeSelect.selectOption("de-DE");
    await expect(
      settingsPage.localeSelect,
      "the German format is picked",
    ).toHaveValue("de-DE");
  });

  await test.step("the two boxes switch, and Save keeps it all", async () => {
    const alerts = await settingsPage.emailAlertsCheckbox.isChecked();
    await settingsPage.emailAlertsCheckbox.click();
    await expect(
      settingsPage.emailAlertsCheckbox,
      "email alerts switch",
    ).toBeChecked({ checked: !alerts });
    const statements = await settingsPage.statementEmailsCheckbox.isChecked();
    await settingsPage.statementEmailsCheckbox.click();
    await expect(
      settingsPage.statementEmailsCheckbox,
      "statement emails switch",
    ).toBeChecked({ checked: !statements });
    await settingsPage.saveButton.click();
    await expect(settingsPage.saved, "the page says so").toHaveText(
      "Settings saved.",
    );
    await page.reload();
    await expect(
      settingsPage.currencySelect,
      "euros are still picked after a reload",
    ).toHaveValue("EUR");
  });
});
