// Android's own parts, as the phone tests of both apps use them: scrolling a
// screen until an element is on it, a finger on a list, pull to refresh, the
// system's permission question, the keyboard, the Home button, and which app is
// in front. Every wait here is for the real thing (an element, an answer from
// Android), never a pause (the iron rule against flaky tests, 2026-12-13).

// The app's Android id.
import { APP_ID } from "./app";

// Scrolls the screen's scrolling part, down (or up) only, until the element
// with this testID is on the screen, and returns it. Android only shows
// Appium what is on the screen, so a line further down must be scrolled to
// first. Never Android's own UiScrollable.scrollIntoView: it jumps to the top
// first, and a swipe at the top is a pull-to-refresh, which reloads the
// screen (found 2026-12-14: Show older's page vanished). Each swipe waits for
// Android's answer (whether it can scroll further), never the clock.
export function scrollTo(testID: string, direction: "down" | "up" = "down") {
  return scrollToSelector(`id=${testID}`, direction);
}

// The same for any selector, for something with no testID of its own.
export async function scrollToSelector(
  selector: string,
  direction: "down" | "up" = "down",
) {
  const element = $(selector);
  // Scrolls until the element shows (true) or there is no more to scroll (false).
  const scrollToTheEnd = async (): Promise<boolean> => {
    for (;;) {
      if (await element.isExisting()) return true;
      const scrollable = await $("android=new UiSelector().scrollable(true)");
      if (!(await scrollable.isExisting())) return false;
      const more = await driver.execute("mobile: scrollGesture", {
        elementId: scrollable.elementId,
        direction,
        percent: 0.6,
      });
      if (!more) return element.isExisting();
    }
  };
  if (await scrollToTheEnd()) return element;
  // The end of what is drawn so far. A screen that just opened may still be
  // getting its lines, and they push the element down, off the screen: so
  // scrolling down goes on while it is waited for (found 2026-12-20: an account's
  // history came a moment late, and its count was never found). Up, the top is
  // the top, and one more swipe there would be a pull to refresh.
  await driver.waitUntil(
    () => (direction === "down" ? scrollToTheEnd() : element.isExisting()),
    {
      timeoutMsg: `${selector} is not on the screen, scrolling ${direction}`,
    },
  );
  return element;
}

// Waits until an element is where it was a moment ago: a list still gliding
// after a swipe takes the next press as "stop", not as a press.
export async function settled(testID: string): Promise<void> {
  let before = "";
  await driver.waitUntil(
    async () => {
      const { x, y } = await $(`id=${testID}`).getLocation();
      const now = `${x},${y}`;
      const same = now === before;
      before = now;
      return same;
    },
    { interval: 100, timeoutMsg: `${testID} never stopped moving` },
  );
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

// Drags a finger over a list, from one height to another (0 is its top, 1 its
// bottom). The finger slows down before it lifts, so the list stops where the
// finger left it: thrown, a long list glides far away, and a swipe back would
// end before its top.
export async function drag(
  testID: string,
  from: number,
  to: number,
): Promise<void> {
  const list = await $(`id=${testID}`);
  const { x, y } = await list.getLocation();
  const { width, height } = await list.getSize();
  const middle = Math.round(x + width / 2);
  const at = (share: number) => Math.round(y + height * share);
  const nearly = to + (from < to ? -0.02 : 0.02);
  await driver
    .action("pointer", { parameters: { pointerType: "touch" } })
    .move({ x: middle, y: at(from) })
    .down()
    .move({ x: middle, y: at(nearly), duration: 400 })
    .move({ x: middle, y: at(to), duration: 300 })
    .up()
    .perform();
}

// Starts a run on a clean screen, whatever was on it before:
//
// - the notification panel is closed, if somebody left it open over the apps;
// - a finger a stopped run left on the screen is lifted. A run stopped in the
//   middle of a touch (Ctrl+C) never lifts it, and Android then throws the next
//   tap away as "Inconsistent event" (found 2026-12-20: the first test after it
//   failed, its tap lost). So the first tap is one nobody misses: the left edge,
//   half way down, where no app has anything to press. Not the status bar: a tap
//   there can pull the notification panel down over the app (found the same day).
export async function startOnCleanScreen(): Promise<void> {
  await driver.execute("mobile: statusBar", { command: "collapse" });
  const { height } = await driver.getWindowSize();
  await driver
    .action("pointer", { parameters: { pointerType: "touch" } })
    .move({ x: 1, y: Math.round(height / 2) })
    .down()
    .up()
    .perform();
}

// Waits until pulling this list down would load it again (`on`), or would not.
// Both apps turn the pull off while a list is scrolled, and on again once it
// rests at its top (usePull in each app's src/components/ui.tsx); Android
// shows it as the part around the list being enabled.
export async function waitForPull(testID: string, on: boolean): Promise<void> {
  const around = $(`//*[@resource-id="${testID}"]/..`);
  await driver.waitUntil(
    async () => (await around.getAttribute("enabled")) === String(on),
    {
      interval: 100,
      timeoutMsg: `pull to refresh on ${testID} never turned ${on ? "on" : "off"}`,
    },
  );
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

// Brings the app back to the front, as tapping its icon does. The bank's app,
// unless another id is given (the test runner's, framework/mobile/runnerApp.ts).
export async function bringAppBack(appId = APP_ID): Promise<void> {
  await driver.execute("mobile: activateApp", { appId });
}

// Closes the app completely, as swiping it away does.
export async function closeApp(appId = APP_ID): Promise<void> {
  await driver.execute("mobile: terminateApp", { appId });
}

// Whether the app is the one in front (Android's own answer: 4 is "running in
// the foreground").
export async function appInFront(appId = APP_ID): Promise<boolean> {
  return (await driver.queryAppState(appId)) === 4;
}
