// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// Sign-up and sign-in through the forms.
import {
  signInWithForm,
  signUpWithForm,
} from "../../../../framework/helpers/bankUi";
// The page objects of the screens used here, shared with the other tests.
import { BankPage } from "../../../../framework/pom/money/BankPage";
import { DevicesPage } from "../../../../framework/pom/you/DevicesPage";
import { RequestsPage } from "../../../../framework/pom/money/RequestsPage";
import { SettingsPage } from "../../../../framework/pom/you/SettingsPage";
import { SignInPrompt } from "../../../../framework/pom/shell/SignInPrompt";

// Settings and Devices, used only through the page
// (md/plans/ui-only-tests-plan.md, Part A+, A18): a setting saved on one
// screen changes how the others show money, and a second browser signed in as
// the same customer is signed out from the Devices page. Screens: Settings,
// Bank, Requests, Devices.

test.describe("Settings and devices (UI only)", { tag: "@ui-only" }, () => {
  // Euros and German number format, saved, then seen on other screens.
  test("euros and German format saved in Settings show on the Bank page and in the Requests form", async ({
    page,
  }) => {
    expected(
      "the preview shows €; saved; after a reload EUR and de-DE; the Bank page's total in €; the Requests form's amount hint 'like 25,00'",
    );
    const bankPage = new BankPage(page);
    const requestsPage = new RequestsPage(page);
    const settingsPage = new SettingsPage(page);

    await test.step("sign up with the form; the Bank page is in dollars", async () => {
      await signUpWithForm(page, "Euro Saver");
      await bankPage.goto();
      await expect(bankPage.total, "a new customer sees dollars").toContainText(
        "$",
      );
    });

    await test.step("pick euros and German format in Settings, and save", async () => {
      await settingsPage.goto();
      await settingsPage.currencySelect.selectOption("EUR");
      await settingsPage.localeSelect.selectOption("de-DE");
      await expect(
        settingsPage.preview,
        "the preview shows euros before saving",
      ).toContainText("€");
      await settingsPage.saveButton.click();
      await expect(settingsPage.saved, "the page says it saved").toBeVisible();
      await page.reload();
      await expect(
        settingsPage.currencySelect,
        "euros after a reload",
      ).toHaveValue("EUR");
      await expect(
        settingsPage.localeSelect,
        "German format after a reload",
      ).toHaveValue("de-DE");
    });

    await test.step("the Bank page shows the total in euros", async () => {
      await bankPage.goto();
      await expect(
        bankPage.total,
        "the total is written in euros",
      ).toContainText("€");
      fact("total", await bankPage.total.innerText());
    });

    await test.step("the Requests form hints an amount the German way", async () => {
      await requestsPage.goto();
      await requestsPage.submitButton.click();
      await expect(
        requestsPage.amountError,
        "the example uses a decimal comma",
      ).toHaveText("Enter an amount like 25,00.");
    });
  });

  // Another browser signed in as the same customer, then signed out from here.
  test("a second browser shows on Devices, and Log out everywhere else signs it out", async ({
    page,
    browser,
    baseURL,
  }) => {
    expected(
      "'2 signed-in devices', 2 rows, 1 marked current; after ending the others 'Signed out 1 other device.', 1 row, the button disabled; the other browser is asked to log in",
    );
    const devicesPage = new DevicesPage(page);
    const otherContext = await browser.newContext({ baseURL });
    const other = await otherContext.newPage();
    const otherBankPage = new BankPage(other);
    const otherSignInPrompt = new SignInPrompt(other);

    let email = "";
    await test.step("sign up here, and sign in with the form in a second browser", async () => {
      email = await signUpWithForm(page, "Two Laptops");
      await signInWithForm(other, email);
    });

    await test.step("Devices lists both browsers, this one marked", async () => {
      await devicesPage.goto();
      await expect(devicesPage.count, "two signed-in devices").toHaveText(
        "2 signed-in devices",
      );
      await expect(devicesPage.deviceRow, "two rows").toHaveCount(2);
      await expect(
        devicesPage.deviceCurrent,
        "one marked as this device",
      ).toHaveCount(1);
    });

    await test.step("press Log out everywhere else", async () => {
      await devicesPage.endOthersButton.click();
      await expect(
        devicesPage.ended,
        "the page says one device was signed out",
      ).toHaveText("Signed out 1 other device.");
      await expect(devicesPage.deviceRow, "one row left").toHaveCount(1);
      await expect(
        devicesPage.endOthersButton,
        "nothing else to sign out",
      ).toBeDisabled();
    });

    await test.step("the second browser is signed out", async () => {
      await otherBankPage.goto();
      await expect(
        otherSignInPrompt.prompt,
        "the other browser is asked to log in",
      ).toBeVisible();
    });

    await otherContext.close();
  });
});
