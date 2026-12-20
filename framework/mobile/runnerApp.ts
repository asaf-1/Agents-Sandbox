// The test runner's phone app (mobile-runner/) as its tests see it: opening it
// on a runner of the test's own, signing in, pressing a line of a list, and
// leaving and coming back. framework/mobile/wdio.runner.conf.ts clears the app
// before each test and stops the test's runner after it.

// adb's forward, Android's own parts, the runner, the relay in front of it, the
// calls from the computer, the result block, and the first screens.
import { adb } from "./adb";
import {
  appInFront,
  bringAppBack,
  closeApp,
  scrollTo,
  scrollToSelector,
  settled,
} from "./android";
import { step } from "./resultBlock";
import { RunnerApi, type RunnerAccount } from "./runnerApi";
import { Relay } from "./relay";
import { startRunnerServer } from "./runnerServer";
import { SignInScreen } from "./runnerScreens/SignInScreen";
import { RunnerTabs } from "./runnerScreens/RunnerTabs";

// The app's Android id (mobile-runner/app.json, android.package), and the port
// it calls on the phone (RUNNER_URL in mobile-runner/src/api.ts).
export const RUNNER_APP_ID = "com.agentssandbox.testrunner";
export const PHONE_RUNNER_PORT = 4300;

// A test's own runner: calls to it from the computer, the relay the phone goes
// through, and its administrator (the first account on a fresh runner).
export type TestRunner = {
  api: RunnerApi;
  relay: Relay;
  admin: RunnerAccount;
};

// What has to be stopped when the test ends.
let running: { stop: () => Promise<void>; relay: Relay } | null = null;

// Starts a runner with the relay in front of it and points the phone at it.
// `settings` are the runner's own TR_* settings for this test.
async function startRunner(settings: Record<string, string>) {
  const server = await startRunnerServer(settings);
  const relay = new Relay(server.baseURL);
  running = { stop: server.stop, relay };
  const port = await relay.open();
  adb("reverse", `tcp:${PHONE_RUNNER_PORT}`, `tcp:${port}`);
  return { api: new RunnerApi(server.baseURL), relay };
}

// Opens the app on a runner of this test's own, which already has its
// administrator.
export function openRunner(
  settings: Record<string, string> = {},
): Promise<TestRunner> {
  return step("open the app on a runner of this test's own", async () => {
    const runner = await startRunner(settings);
    const admin = await runner.api.signUp("the-admin", {
      inviteCode: settings.TR_INVITE_CODE,
    });
    await openApp();
    return { ...runner, admin };
  });
}

// The same on a runner with no account at all, for one that makes none.
export function openEmptyRunner(
  settings: Record<string, string>,
): Promise<Omit<TestRunner, "admin">> {
  return step(
    "open the app on an empty runner of this test's own",
    async () => {
      const runner = await startRunner(settings);
      await openApp();
      return runner;
    },
  );
}

// Takes the runner away and puts another in its place, at the same address for
// the phone: a runner that moved on to a new version. The app is left as it is.
// The new one knows nobody.
export function changeRunner(
  settings: Record<string, string> = {},
): Promise<Omit<TestRunner, "admin">> {
  return step("change the runner for another one", async () => {
    await stopRunner();
    return startRunner(settings);
  });
}

// After a test: the phone's forward removed, the relay and the runner stopped.
export async function stopRunner(): Promise<void> {
  const last = running;
  running = null;
  if (!last) return;
  try {
    adb("reverse", "--remove", `tcp:${PHONE_RUNNER_PORT}`);
  } catch {
    // The emulator may already be gone.
  }
  await last.relay.cut();
  await last.stop();
}

// Signs an account in by typing; done when the Dashboard shows its numbers and
// its suites, which arrive apart: a test that scrolls to a suite before it is
// drawn goes past it.
export function signInToRunner(account: RunnerAccount): Promise<void> {
  return step(`sign ${account.username} in by typing`, async () => {
    await new SignInScreen().signIn(account.username, account.password);
    await expect(new RunnerTabs().dashboardRuns).toBeDisplayed({
      message: "the Dashboard shows its numbers after the sign-in",
    });
    await expect($("id=flow-group-smoke")).toBeDisplayed({
      message: "and the suites to run",
    });
  });
}

// --- Leaving and coming back -------------------------------------------------

export const openApp = () => bringAppBack(RUNNER_APP_ID);
export const closeRunnerApp = () => closeApp(RUNNER_APP_ID);
export const runnerInFront = () => appInFront(RUNNER_APP_ID);

// --- On the screen ------------------------------------------------------------

// The element that shows exactly this text: on the screen now, or scrolled to.
const withText = (text: string) =>
  `android=new UiSelector().text(${JSON.stringify(text)})`;
export function textOnScreen(text: string) {
  return $(withText(text));
}
export function scrollToText(text: string) {
  return scrollToSelector(withText(text));
}

// Scrolls to a line, waits for the list to stop, and presses it.
export async function pressLine(
  testID: string,
  direction: "down" | "up" = "down",
): Promise<void> {
  await scrollTo(testID, direction);
  await settled(testID);
  await $(`id=${testID}`).click();
}
