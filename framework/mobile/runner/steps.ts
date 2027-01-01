// The steps more than one test of the Test Runner app takes on its screens, and
// its own version.

// Reading the app's version, and paths.
import { readFileSync } from "node:fs";
import path from "node:path";
// A press, looking at a screen, the result block, and the screens.
import { press } from "../android";
import type { AnyPage } from "../look";
import { step } from "../resultBlock";
import { DashboardPage } from "./pom/DashboardPage";
import { HistoryPage } from "./pom/HistoryPage";
import { LogPage } from "./pom/LogPage";
import { ReportsPage } from "./pom/ReportsPage";
import { RunPage } from "./pom/RunPage";
import { RunViewPage } from "./pom/RunViewPage";
import { SettingsPage } from "./pom/SettingsPage";
import { SignInPage } from "./pom/SignInPage";
import { TriagePage } from "./pom/TriagePage";
import { UsersPage } from "./pom/UsersPage";
import { RunnerTabs, type TabName } from "./pom/shell/RunnerTabs";
import { RunSheet } from "./pom/shell/RunSheet";

// The screen each tab opens.
export const TAB_SCREENS: Record<TabName, AnyPage> = {
  dashboard: new DashboardPage(),
  run: new RunPage(),
  history: new HistoryPage(),
  reports: new ReportsPage(),
  triage: new TriagePage(),
  settings: new SettingsPage(),
};

// The app's version, from the one place it is written; a version just above it,
// and the setting of a runner that serves nothing older than that.
const APP_JSON = path.resolve(__dirname, "../../../mobile-runner/app.json");
export const runnerAppVersion: string = JSON.parse(
  readFileSync(APP_JSON, "utf8"),
).expo.version;
export const newerVersion = `${Number(runnerAppVersion.split(".")[0]) + 1}.0.0`;
export const NEWER_ONLY = { TR_OLDEST_APP_VERSION: newerVersion };

// Fills Create account, as a person does, and sends it. The form is open.
export async function createAccount(form: {
  username: string;
  password: string;
  invite: string;
}): Promise<void> {
  const signIn = new SignInPage();
  await signIn.newUsername.setValue(form.username);
  await signIn.newPassword.setValue(form.password);
  await signIn.invite.setValue(form.invite);
  await signIn.create.click();
}

// Starts a suite from the Dashboard's list, through the sheet; done when the
// run's screen is open.
export async function startFromDashboard(flowId: string): Promise<void> {
  const sheet = new RunSheet();
  await step(`press ${flowId} on the Dashboard, then Start run`, async () => {
    await press(new DashboardPage().suite(flowId));
    await sheet.start.click();
    await expect(new RunViewPage().page).toBeDisplayed({
      message: "Start run opens the run's own screen",
    });
  });
}

// Opens a past run from History, then its console output.
export async function openOutput(runNumber: number): Promise<void> {
  const view = new RunViewPage();
  await step(
    `open run #${runNumber} from History, then its output`,
    async () => {
      await new RunnerTabs().open("history");
      await press(new HistoryPage().run(runNumber));
      await view.resultsDrawn();
      await press(view.output);
      await expect(new LogPage().job.value).toBeDisplayed({
        message: "the console output opens with a job chosen",
      });
    },
  );
}

// Opens Users from Settings, as its administrator; done when the accounts show.
export async function openUsers(administrator: string): Promise<void> {
  await new RunnerTabs().open("settings");
  await press(new SettingsPage().users);
  await new UsersPage().person(administrator).waitForDisplayed();
}
