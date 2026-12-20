// The app and the runner are two versions (Part 5 of
// md/plans/runner-app-plan.md): an app older than the runner serves shows
// "Update required" with both versions and nothing else, and Check again goes on
// once the runner serves it.
//
// How a runner is made to need a newer app without touching anyone else's: the
// test's own runner starts with TR_OLDEST_APP_VERSION one major version above
// the app's (read from mobile-runner/app.json, never written here). The test
// then changes it for a runner that serves the app.

// Reading the app's version, and paths.
import { readFileSync } from "node:fs";
import path from "node:path";
// The app on a runner of the test's own; the result block; the screens.
import {
  changeRunner,
  openEmptyRunner,
  openRunner,
  signInToRunner,
} from "../../framework/mobile/runnerApp";
import { scrollTo } from "../../framework/mobile/android";
import { expected, fact, step } from "../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../framework/mobile/runnerScreens/RunnerTabs";
import { SignInScreen } from "../../framework/mobile/runnerScreens/SignInScreen";
import { UpdateScreen } from "../../framework/mobile/runnerScreens/UpdateScreen";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const auth = new SignInScreen();
const update = new UpdateScreen();

// The app's version, from the one place it is written, and the newer one a
// test's runner asks for.
const APP_JSON = path.resolve(__dirname, "../../mobile-runner/app.json");
const appVersion: string = JSON.parse(readFileSync(APP_JSON, "utf8")).expo
  .version;
const needs = `${Number(appVersion.split(".")[0]) + 1}.0.0`;
const NEWER_ONLY = { TR_OLDEST_APP_VERSION: needs };

// Update required is on, with this app's version and the runner's.
async function showsBothVersions(): Promise<void> {
  fact("app version", appVersion);
  fact("runner needs", needs);
  await expect(update.page).toBeDisplayed({
    message: "the app shows Update required when the runner needs a newer app",
  });
  await expect(update.appVersion).toHaveText(appVersion, {
    message: "Your version is the app's own, from app.json",
  });
  await expect(update.requiredVersion).toHaveText(`${needs} or later`, {
    message: "Required version is the oldest the runner serves",
  });
}

describe("The Test Runner app and the runner are two versions", () => {
  it("an app too old for the runner opens on Update required; Check again stays until the runner serves it, then shows Sign in", async () => {
    expected(
      "on a runner that needs a newer app: Update required, Your version = the app's, Required version = the runner's 'or later', no Sign in; Check again asks once more and stays; on a runner that serves it, Check again shows Sign in",
    );
    const strict = await openEmptyRunner(NEWER_ONLY);
    await step("the app shows Update required, and no Sign in", async () => {
      await showsBothVersions();
      await expect(auth.page).not.toBeExisting({
        message: "nothing shows behind Update required",
      });
    });

    await step(
      "Check again asks the runner, and the screen stays",
      async () => {
        const before = strict.relay.count("GET", "/api/session");
        await (await scrollTo("update-check-again")).click();
        await driver.waitUntil(
          () => strict.relay.count("GET", "/api/session") === before + 1,
          { timeoutMsg: "Check again did not ask the runner once more" },
        );
        await expect(update.checkAgain).toBeEnabled({
          message: "Check again can be pressed again: the screen stayed",
        });
        await expect(auth.page).not.toBeExisting({
          message: "an app still too old does not get to Sign in",
        });
      },
    );

    await changeRunner();
    await step(
      "on a runner that serves the app, Check again goes on",
      async () => {
        await update.checkAgain.click();
        await expect(auth.page).toBeDisplayed({
          message: "Check again reaches Sign in once the runner serves the app",
        });
        await expect(update.page).not.toBeExisting({
          message: "Update required is gone",
        });
      },
    );
  });

  it("a runner that moves on while someone is signed in shows Update required instead of the tabs", async () => {
    expected(
      "signed in on the Dashboard, the runner is changed for one that needs a newer app: Refresh shows Update required and no tabs; once a runner serves the app, Check again shows Sign in, which says the session ended",
    );
    const { admin } = await openRunner();
    await signInToRunner(admin);

    await changeRunner(NEWER_ONLY);
    await step("press Refresh on the Dashboard", async () => {
      await tabs.refresh.click();
      await showsBothVersions();
      await expect(tabs.tab("dashboard")).not.toBeExisting({
        message: "the tabs are gone: nothing else shows",
      });
    });

    await changeRunner();
    await step("Check again, on a runner that serves the app", async () => {
      await (await scrollTo("update-check-again")).click();
      await expect(auth.error).toHaveText(
        "Your session has ended. Sign in again.",
        { message: "Sign in says why the person has to sign in again" },
      );
      await expect(update.page).not.toBeExisting({
        message: "Update required is gone",
      });
    });
  });
});
