// Pull to refresh, checked the same way in both phone apps: a pull at the top of
// a screen asks the server again, and a scroll down and back up never does. Asaf
// found the second half broken on 2026-12-19: Android takes a swipe that brings
// a list back to its top as a pull, so every scroll refreshed.
//
// How it is seen: the app's calls go through a relay that remembers each one
// (relay.ts), so a refresh is a call that was made, and no refresh is no call.

// A finger on a list, the relay, and the result block.
import { drag, waitForPull } from "./android";
import type { Relay } from "./relay";
import { fact, step } from "./resultBlock";

// One screen: its name, its list's testID, the address it loads from, and how
// to open it.
export type LoadingScreen = {
  what: string;
  list: string;
  address: string;
  open: () => Promise<unknown>;
};

// Opens each screen, scrolls it down and back to its top in one long swipe,
// pulls it, and scrolls it once more. Only the pull may ask, and only once. What
// is wrong is gathered and said together at the end, so one bad screen never
// hides the next.
export async function expectOnlyPullsRefresh(
  relay: Relay,
  screens: LoadingScreen[],
): Promise<void> {
  const refreshedByScroll: string[] = [];
  const askedTwice: string[] = [];
  for (const screen of screens) {
    const { scroll, pull } = await step(
      `${screen.what}: a scroll asks for nothing, a pull asks once`,
      () => scrollPullScroll(relay, screen),
    );
    fact(screen.what, `scroll ${scroll} calls, pull ${pull} calls`);
    if (scroll) refreshedByScroll.push(screen.what);
    if (pull !== 1) askedTwice.push(screen.what);
  }
  const wrong = [
    refreshedByScroll.length
      ? `a scroll refreshed: ${refreshedByScroll.join(", ")}`
      : "",
    askedTwice.length
      ? `one pull asked more than once: ${askedTwice.join(", ")}`
      : "",
  ].filter(Boolean);
  if (wrong.length) throw new Error(wrong.join("; "));
}

// One screen: how many calls its first scroll made (none, when it is right),
// and how many the pull did, up to the end of another scroll after it (one).
async function scrollPullScroll(
  relay: Relay,
  { what, list, address, open }: LoadingScreen,
): Promise<{ scroll: number; pull: number }> {
  const asked = () => relay.count("GET", address);
  const waitForCalls = (times: number, why: string) =>
    driver.waitUntil(async () => asked() >= times, {
      interval: 100,
      timeoutMsg: `${why}: ${address} was never asked`,
    });
  // Down a little, then back up in one long swipe that goes on past the top: the
  // swipe Android takes for a pull. The pull is off while the list is away from
  // its top, so the list did move.
  const scroll = async () => {
    await drag(list, 0.6, 0.4);
    await waitForPull(list, false);
    await drag(list, 0.2, 0.9);
    await waitForPull(list, true);
  };

  // Opening the screen asks once; that is not a refresh.
  const before = asked();
  await open();
  await waitForCalls(before + 1, `opening ${what}`);
  await waitForPull(list, true);
  await scroll();
  const scrolled = asked();

  // At rest at its top, the same swipe is a pull. The scroll after it gives a
  // second, late call the time to show.
  await drag(list, 0.2, 0.9);
  await waitForCalls(scrolled + 1, `pulling ${what} down`);
  await scroll();
  return { scroll: scrolled - before - 1, pull: asked() - scrolled };
}
