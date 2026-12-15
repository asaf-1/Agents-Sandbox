// The app and the bank are two versions (Part 10 of
// md/plans/mobile-app-plan.md): an app older than the bank serves shows
// "Update required" with both versions, and Check again carries on once the
// bank serves it.
//
// How the bank is made to need a newer app without touching anyone else's:
// this test starts a bank of its own with BANK_OLDEST_APP_VERSION one major
// version above the app's (read from mobile/app.json, never written here),
// and points the phone at it the way no-network.spec.ts cuts it off (the app
// reaches a bank only through `adb reverse`). Then the phone goes back to the
// run's bank, always, even when the test fails, and the test's bank stops.

// Reading the app's version, and paths.
import { readFileSync } from "node:fs";
import path from "node:path";
// adb's forward, closing and opening the app, a bank of the test's own, the
// result block, and the screens.
import { bankPort, forwardBank } from "../../framework/mobile/adb";
import {
  bringAppBack,
  closeApp,
  scrollTo,
} from "../../framework/mobile/android";
import { startBankServer } from "../../framework/mobile/bankServer";
import { expected, fact, step } from "../../framework/mobile/resultBlock";
import { LoginScreen } from "../../framework/mobile/screens/LoginScreen";
import { UpdateScreen } from "../../framework/mobile/screens/UpdateScreen";

// The screens, found by their testIDs.
const login = new LoginScreen();
const update = new UpdateScreen();

// The app's version, from the one place it is written (mobile/app.json).
const APP_JSON = path.resolve(__dirname, "..", "..", "mobile", "app.json");
const appVersion: string = JSON.parse(readFileSync(APP_JSON, "utf8")).expo
  .version;

describe("The app and the bank are two versions", () => {
  it("an app older than the bank serves shows Update required; Check again goes on once the bank serves it", async () => {
    expected(
      "on a bank that needs a newer app: Update required, Your version = the app's, Required version = the bank's 'or later', no Sign in behind it; back on the run's bank, Check again shows Sign in",
    );
    const needs = `${Number(appVersion.split(".")[0]) + 1}.0.0`;
    fact("app version", appVersion);
    fact("bank needs", needs);

    // A bank of this test's own that serves only apps from `needs` up.
    const strict = await step(
      "start a bank of this test's own that serves only newer apps",
      () =>
        startBankServer({
          settings: { BANK_OLDEST_APP_VERSION: needs },
          logName: "bank-app-version.log",
        }),
    );

    try {
      // The app opened on that bank: its first call is refused as too old.
      await step(
        "close the app, point the phone at that bank, open the app",
        async () => {
          await closeApp();
          forwardBank(strict.port);
          await bringAppBack();
        },
      );
      await step(
        "the app shows Update required with both versions",
        async () => {
          await expect(update.page).toBeDisplayed({
            message:
              "the app shows Update required when the bank needs a newer app",
          });
          await expect(update.appVersion).toHaveText(appVersion, {
            message: "Your version is the app's own, from app.json",
          });
          await expect(update.requiredVersion).toHaveText(`${needs} or later`, {
            message: "Required version is the oldest the bank serves",
          });
          await expect(login.page).not.toBeExisting({
            message: "nothing shows behind Update required",
          });
        },
      );
    } finally {
      // The way back to the run's bank, and this test's bank stopped,
      // whatever happened above.
      forwardBank(bankPort());
      await strict.stop();
    }

    // Back on the run's bank, which serves this app: Check again goes on.
    await step(
      "on the run's bank, Check again leaves for Sign in",
      async () => {
        await (await scrollTo("update-check-again")).click();
        await expect(login.page).toBeDisplayed({
          message: "Check again reaches Sign in once the bank serves the app",
        });
        await expect(update.page).not.toBeExisting({
          message: "Update required is gone",
        });
      },
    );
  });
});
