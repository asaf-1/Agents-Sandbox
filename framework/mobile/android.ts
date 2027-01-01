// Android's own parts, as the phone tests of both apps use them: scrolling a
// screen until an element is on it, a finger on a list, pull to refresh, the
// system's permission question, the keyboard, the Home button, and which app is
// in front. Every wait here is for the real thing (an element, an answer from
// Android), never a pause (the iron rule against flaky tests, 2026-12-13).

// The app's Android id, and adb, for where the keyboard is.
import { APP_ID } from "./app";
import { adb } from "./adb";

// Something on the screen: an element of a page object (framework/mobile/pom),
// or its testID.
export type Part = ReturnType<typeof $> | string;

// The selector of a part, and its testID alone (for a message, and for what
// Android is asked by name). Asking a part for its selector never needs it to be
// on the screen.
async function selectorOf(part: Part): Promise<string> {
  return typeof part === "string" ? `id=${part}` : String(await part.selector);
}
export async function testIDOf(part: Part): Promise<string> {
  return (await selectorOf(part)).replace(/^id=/, "");
}

// Scrolls the screen's scrolling part, down (or up) only, until this part is
// on the screen, and returns it. Android only shows
// Appium what is on the screen, so a line further down must be scrolled to
// first. Never Android's own UiScrollable.scrollIntoView: it jumps to the top
// first, and a swipe at the top is a pull-to-refresh, which reloads the
// screen (found 2026-12-14: Show older's page vanished). Each swipe waits for
// Android's answer (whether it can scroll further), never the clock.
export async function scrollTo(part: Part, direction: "down" | "up" = "down") {
  return scrollToSelector(await selectorOf(part), direction);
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
export async function settled(part: Part): Promise<void> {
  const selector = await selectorOf(part);
  let before = "";
  await driver.waitUntil(
    async () => {
      const { x, y } = await $(selector).getLocation();
      const now = `${x},${y}`;
      const same = now === before;
      before = now;
      return same;
    },
    { interval: 100, timeoutMsg: `${selector} never stopped moving` },
  );
}

// Scrolls to a part, waits for the list to stop, and presses it.
export async function press(
  part: Part,
  direction: "down" | "up" = "down",
): Promise<void> {
  await scrollTo(part, direction);
  await settled(part);
  await $(await selectorOf(part)).click();
}

// Pulls a screen down from its top, the way a person refreshes it.
export async function pullDown(page: Part): Promise<void> {
  const screen = await $(await selectorOf(page));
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

// Waits until Android's own settings are on the screen, after the app opened them.
// The app is no longer in front a moment before they show; brought back then, the
// app would end up behind them (found 2027-01-01).
export async function androidSettingsShown(): Promise<void> {
  const settings =
    'android=new UiSelector().packageName("com.android.settings")';
  await driver.waitUntil(async () => (await $$(settings).length) > 0, {
    timeoutMsg: "Android's settings never opened",
  });
}

// Android's own question over the app ("Delete payee?"): its yes (the right
// button) and its no.
export const alertDialog = {
  get yes() {
    return $("id=android:id/button1");
  },
  get no() {
    return $("id=android:id/button2");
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

// Where the keyboard's top edge is, in the screen's pixels; null while no
// keyboard is open. Android tells it: the keyboard's window starts at `frame`,
// and it covers everything from `mGivenContentInsets`' top down.
export function keyboardTop(): number | null {
  const window = adb("shell", "dumpsys", "window", "InputMethod");
  const frame = /\bframe=\[\d+,(\d+)\]/.exec(window);
  const covered = /mGivenContentInsets=\[\d+,(\d+)\]/.exec(window);
  if (!frame || !covered || Number(covered[1]) === 0) return null;
  return Number(frame[1]) + Number(covered[1]);
}

// Waits until the keyboard is open and every element named is whole and above
// it, so a person sees it without scrolling. One the keyboard covers, even in
// part, ends at the keyboard's top exactly (Android cuts it there), so it must
// end above it. Fails with what it found.
export async function seenOverKeyboard(
  parts: Part[],
  why: string,
): Promise<void> {
  const testIDs: string[] = [];
  for (const part of parts) testIDs.push(await testIDOf(part));
  let found = "";
  await driver
    .waitUntil(
      async () => {
        const top = (await driver.isKeyboardShown()) ? keyboardTop() : null;
        if (top === null) {
          found = "no keyboard open";
          return false;
        }
        const hidden: string[] = [];
        for (const testID of testIDs) {
          const element = $(`id=${testID}`);
          const rect = (await element.isDisplayed())
            ? await driver.getElementRect(await element.elementId)
            : null;
          if (!rect || rect.height <= 0 || rect.y + rect.height >= top)
            hidden.push(
              rect
                ? `${testID} (${rect.y} to ${rect.y + rect.height})`
                : `${testID} (not on the screen)`,
            );
        }
        found = hidden.length
          ? `the keyboard starts at ${top}; covered: ${hidden.join(", ")}`
          : "";
        return hidden.length === 0;
      },
      { timeout: 8000, interval: 250, timeoutMsg: "never" },
    )
    .catch(() => {
      throw new Error(`${why}: ${found}`);
    });
}

// Scrolls to the form, then taps each box in turn, the way a person moves down
// a form, and checks the box and the form's button are both in sight above the
// keyboard each time.
// `tall`: a form taller than the screen (the bank's Loans, Edit profile), where
// a person closes the keyboard and scrolls down to each next box first.
export async function typeDownTheForm(
  formBoxes: Part[],
  formButton: Part,
  { tall = false }: { tall?: boolean } = {},
): Promise<void> {
  // Their testIDs, for the messages.
  const button = await testIDOf(formButton);
  const boxes: string[] = [];
  for (const box of formBoxes) boxes.push(await testIDOf(box));

  // The form is scrolled to first, with the keyboard closed, as a person does;
  // after that nothing is scrolled by hand, unless the form is tall.
  await scrollTo(boxes[0]);
  for (const box of boxes) {
    if (tall) {
      await hideKeyboardIfShown();
      await scrollTo(box);
    }
    await $(`id=${box}`).click();
    await seenOverKeyboard(
      [box, button],
      `typing in ${box}, the box and ${button} are both in sight`,
    );
  }
  await hideKeyboardIfShown();
}

// Presses the keyboard's action key (Next, Done…) in the box that has the
// cursor, the way a person taps it.
export async function pressKeyboardAction(
  action: "next" | "done",
): Promise<void> {
  await driver.execute("mobile: performEditorAction", { action });
}

// Turns the phone, and waits until the app is really drawn that way: its screen
// is wider than it is high, or the other way round.
export async function turnPhone(way: "LANDSCAPE" | "PORTRAIT"): Promise<void> {
  await driver.setOrientation(way);
  const app = $("id=android:id/content");
  await driver.waitUntil(
    async () => {
      const { width, height } = await app.getSize();
      return way === "LANDSCAPE" ? width > height : height > width;
    },
    { interval: 100, timeoutMsg: `the app was never drawn in ${way}` },
  );
}

// Presses Android's Home button: the app goes to the background.
export async function pressHome(): Promise<void> {
  await driver.execute("mobile: pressKey", { keycode: 3 });
}

// Brings the app back to the front, as tapping its icon does, and waits until
// something of the app itself is on the screen. Android answers sooner: for
// about half a second its own home screen is still there, and a test that
// looked then took the home screen's lists for the app's (found 2026-12-25).
// "In front" (appInFront) is not enough: Android says so before the app has
// drawn anything. The bank's app, unless another id is given (the test
// runner's, framework/mobile/runnerApp.ts).
export async function bringAppBack(appId = APP_ID): Promise<void> {
  await driver.execute("mobile: activateApp", { appId });
  const ofTheApp = `android=new UiSelector().packageName("${appId}")`;
  await driver.waitUntil(async () => (await $$(ofTheApp).length) > 0, {
    timeout: 30_000,
    timeoutMsg: `${appId} was opened, but never came on the screen`,
  });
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
