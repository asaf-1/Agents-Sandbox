// The app and the runner are two versions (Part 5 of
// md/plans/runner-app-plan.md): an app older than the runner serves shows
// "Update required" with both versions and nothing else, and Check again goes on
// once the runner serves it.
//
// How a runner is made to need a newer app without touching anyone else's: the
// test's own runner starts with TR_OLDEST_APP_VERSION one major version above
// the app's (read from mobile-runner/app.json, never written here). The test
// then changes it for a runner that serves the app.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import { scrollTo } from "../../../../framework/mobile/android";
import {
  changeRunner,
  openEmptyRunner,
  openRunner,
  signInToRunner,
} from "../../../../framework/mobile/runnerApp";
import { expected, fact, step } from "../../../../framework/mobile/resultBlock";
import {
  NEWER_ONLY,
  newerVersion,
  runnerAppVersion,
} from "../../../../framework/mobile/runner/steps";
import { RunnerTabs } from "../../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { SignInPage } from "../../../../framework/mobile/runner/pom/SignInPage";
import { UpdatePage } from "../../../../framework/mobile/runner/pom/UpdatePage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const auth = new SignInPage();
const update = new UpdatePage();

// Update required is on, with this app's version and the runner's.
async function showsBothVersions(): Promise<void> {
  fact("app version", runnerAppVersion);
  fact("runner needs", newerVersion);
  await expect(update.page).toBeDisplayed({
    message: "the app shows Update required when the runner needs a newer app",
  });
  await expect(update.appVersion).toHaveText(runnerAppVersion, {
    message: "Your version is the app's own, from app.json",
  });
  await expect(update.requiredVersion).toHaveText(`${newerVersion} or later`, {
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
        await (await scrollTo(update.checkAgain)).click();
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
      await (await scrollTo(update.checkAgain)).click();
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
