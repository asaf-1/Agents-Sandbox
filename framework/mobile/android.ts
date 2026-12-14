// Android's own parts, as the phone tests use them: scrolling a screen until
// an element is on it, the system's permission question, the keyboard, the
// Home button, and which app is in front. Every wait here is for the real
// thing (an element, an answer from Android), never a pause (the iron rule
// against flaky tests, 2026-12-13).

// The app's Android id.
import { APP_ID } from "./app";

// Scrolls the screen's scrolling part, down (or up) only, until the element
// with this testID is on the screen, and returns it. Android only shows
// Appium what is on the screen, so a line further down must be scrolled to
// first. Never Android's own UiScrollable.scrollIntoView: it jumps to the top
// first, and a swipe at the top is a pull-to-refresh, which reloads the
// screen (found 2026-12-14: Show older's page vanished). Each swipe waits for
// Android's answer (whether it can scroll further), never the clock.
export async function scrollTo(
  testID: string,
  direction: "down" | "up" = "down",
) {
  const element = $(`id=${testID}`);
  for (;;) {
    if (await element.isExisting()) return element;
    const scrollable = await $("android=new UiSelector().scrollable(true)");
    if (!(await scrollable.isExisting())) break;
    const more = await driver.execute("mobile: scrollGesture", {
      elementId: scrollable.elementId,
      direction,
      percent: 0.6,
    });
    if (!more) break;
  }
  // The end of the screen: the element may still be drawing (a screen that
  // just opened).
  await element.waitForExist({
    timeoutMsg: `${testID} is not on the screen, scrolling ${direction}`,
  });
  return element;
}

// Pulls a screen down from its top, the way a person refreshes it.
export async function pullDown(testID: string): Promise<void> {
  const screen = await $(`id=${testID}`);
  await driver.execute("mobile: swipeGesture", {
    elementId: screen.elementId,
    direction: "down",
    percent: 0.8,
  });
}

// Android's question "Allow Sandbox Bank to send you notifications?", and its
// two answers (Android's own permission screen, not the app's).
export const permissionDialog = {
  get allow() {
    return $("id=com.android.permissioncontroller:id/permission_allow_button");
  },
  get deny() {
    return $("id=com.android.permissioncontroller:id/permission_deny_button");
  },
};

// Whether Android's keyboard is open now.
export function keyboardShown(): Promise<boolean> {
  return driver.isKeyboardShown();
}

// Closes the keyboard when it is open (Appium's typing does not always open
// it, and asking to hide a closed one is an error).
export async function hideKeyboardIfShown(): Promise<void> {
  if (await driver.isKeyboardShown()) await driver.hideKeyboard();
}

// Presses the keyboard's action key (Next, Done…) in the box that has the
// cursor, the way a person taps it.
export async function pressKeyboardAction(
  action: "next" | "done",
): Promise<void> {
  await driver.execute("mobile: performEditorAction", { action });
}

// Presses Android's Home button: the app goes to the background.
export async function pressHome(): Promise<void> {
  await driver.execute("mobile: pressKey", { keycode: 3 });
}

// Brings the app back to the front, as tapping its icon does.
export async function bringAppBack(): Promise<void> {
  await driver.execute("mobile: activateApp", { appId: APP_ID });
}

// Closes the app completely, as swiping it away does.
export async function closeApp(): Promise<void> {
  await driver.execute("mobile: terminateApp", { appId: APP_ID });
}

// Whether the app is the one in front (Android's own answer: 4 is "running in
// the foreground").
export async function appInFront(): Promise<boolean> {
  return (await driver.queryAppState(APP_ID)) === 4;
}
