// The app and the bank are two versions (Part 10 of
// md/plans/mobile-app-plan.md): an app older than the bank serves shows
// "Update required" with both versions, and Check again carries on once the
// bank serves it.
//
// How the bank is made to need a newer app without touching anyone else's:
// the test gets a bank of its own (framework/mobile/steps.ts) with
// BANK_OLDEST_APP_VERSION one major version above the app's (read from
// mobile/app.json, never written here),
// and points the phone at it the way no-network.spec.ts cuts it off (the app
// reaches a bank only through `adb reverse`). Then the phone goes back to the
// run's bank, always, even when the test fails, and the test's bank stops.

// Scrolling; the result block; a bank that needs a newer app; the screens.
import { scrollTo } from "../../../../framework/mobile/android";
import { expected, step } from "../../../../framework/mobile/resultBlock";
import {
  appVersion,
  onBankThatNeedsNewerApp,
} from "../../../../framework/mobile/steps";
import { LoginPage } from "../../../../framework/mobile/pom/auth/LoginPage";
import { UpdatePage } from "../../../../framework/mobile/pom/auth/UpdatePage";

// The screens, found by their testIDs.
const login = new LoginPage();
const update = new UpdatePage();

describe("The app and the bank are two versions", () => {
  it("an app older than the bank serves shows Update required; Check again goes on once the bank serves it", async () => {
    expected(
      "on a bank that needs a newer app: Update required, Your version = the app's, Required version = the bank's 'or later', no Sign in behind it; back on the run's bank, Check again shows Sign in",
    );
    await onBankThatNeedsNewerApp((needs) =>
      step("the app shows Update required with both versions", async () => {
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
      }),
    );

    // Back on the run's bank, which serves this app: Check again goes on.
    await step(
      "on the run's bank, Check again leaves for Sign in",
      async () => {
        await (await scrollTo(update.checkAgain)).click();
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
