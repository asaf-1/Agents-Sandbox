// How the phone tests look at a screen: it is open and has its data, and for
// Smoke, every part of it is in its place.

// Scrolling to a part, the result block, and a screen's Back.
import { scrollTo, type Part } from "./android";
import { step } from "./resultBlock";
import { Tabs } from "./pom/shell/Tabs";

// The app's spinner, on any screen: every screen shows one while it asks its
// server, with a testID that ends in "-loading" in the bank's app and is "loading"
// in the Test Runner app.
const SPINNER = 'android=new UiSelector().resourceIdMatches("(.*-)?loading")';

// A screen object: its whole page, as every one has.
export type AnyPage = { page: Exclude<Part, string> };

// Waits until a screen is open and no longer asks its server, so what is looked
// for next is there without a wait, and nothing above it is scrolled past.
export async function isOpen(name: string, screen: AnyPage): Promise<void> {
  await expect(screen.page).toBeDisplayed({ message: `${name} is open` });
  await $(SPINNER).waitForExist({
    reverse: true,
    timeoutMsg: `${name} never stopped loading`,
  });
}

// Smoke for one screen: open, with no problem on it, and every part in its
// place. The parts are named from the top of the screen to its bottom, and the
// screen is scrolled down to each, the way a person reads it.
export async function seeWhole(
  name: string,
  screen: AnyPage,
  problem: Part | null,
  parts: [string, Part][],
): Promise<void> {
  await step(`${name}: every part is in its place`, async () => {
    await isOpen(name, screen);
    if (problem) {
      await expect(problem).not.toBeExisting({
        message: `${name} shows no problem`,
      });
    }
    for (const [what, part] of parts) {
      await expect(await scrollTo(part)).toBeDisplayed({
        message: `${name} shows ${what}`,
      });
    }
  });
}

// Presses the screen's own Back, at its top, and waits for the screen it was
// opened from.
export async function backTo(name: string, screen: AnyPage): Promise<void> {
  await new Tabs().back.click();
  await isOpen(name, screen);
}

// Presses one of several choices (an account, a range, a currency) and sees it
// chosen.
export async function choose(what: string, choice: Part): Promise<void> {
  await (await scrollTo(choice)).click();
  await expect(choice as Exclude<Part, string>).toHaveAttribute(
    "selected",
    "true",
    { message: `${what} is chosen` },
  );
}
