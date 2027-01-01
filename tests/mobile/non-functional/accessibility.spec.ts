// Screen readers (Part 5 of md/plans/mobile-app-plan.md): on the app's main
// screens, everything a person can tap has a name TalkBack can read out (its
// label or its own text). The test reads Android's view of each screen, top
// to bottom, scrolling until the screen can scroll no further.

// The run key; scrolling; the app's id; signing in; the customer; the result
// block; the screens.
import { uniqueRunKey } from "../../../framework/helpers/testData";
import { scrollTo } from "../../../framework/mobile/android";
import { APP_ID, signInOnPhone } from "../../../framework/mobile/app";
import { signUpCustomer } from "../../../framework/mobile/bankApi";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import { CardsPage } from "../../../framework/mobile/pom/money/CardsPage";
import { HomePage } from "../../../framework/mobile/pom/home/HomePage";
import { MorePage } from "../../../framework/mobile/pom/shell/MorePage";
import { PayHomePage } from "../../../framework/mobile/pom/money/PayHomePage";
import { PracticePage } from "../../../framework/mobile/pom/practice/PracticePage";
import { ProfilePage } from "../../../framework/mobile/pom/you/ProfilePage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";
import { TransferPage } from "../../../framework/mobile/pom/money/TransferPage";

// The screens, found by their testIDs, and one screen's whole page.
const tabs = new Tabs();
const home = new HomePage();
const pay = new PayHomePage();
const transfer = new TransferPage();
const cards = new CardsPage();
const practice = new PracticePage();
const profile = new ProfilePage();
const more = new MorePage();
type ScreenPart = ReturnType<typeof $>;

// Every element of the app on the screen now that can be tapped but has no
// name, as "its testID (its kind)". Android's own parts (the clock bar, the
// system's buttons) are not the app's and are left out.
async function namelessTappables(): Promise<string[]> {
  const source = await driver.getPageSource();
  const nameless: string[] = [];
  for (const tag of source.match(/<[\w.$]+\s[^>]*>/g) ?? []) {
    // Android writes a value in single quotes when it holds double quotes
    // ('"Log out everywhere else" …', found 2026-12-14), so both are read.
    const attrs = Object.fromEntries(
      [...tag.matchAll(/([\w-]+)=(?:"([^"]*)"|'([^']*)')/g)].map((m) => [
        m[1],
        m[2] ?? m[3],
      ]),
    );
    if (attrs.package !== APP_ID || attrs.clickable !== "true") continue;
    if ((attrs["content-desc"] ?? "").trim() || (attrs.text ?? "").trim())
      continue;
    // Android's own words for it, as evidence in the result block.
    const raw = /content-desc=.{0,50}/.exec(tag)?.[0] ?? "no content-desc";
    nameless.push(`${attrs["resource-id"] || "no id"} (${attrs.class}) ${raw}`);
  }
  return nameless;
}

// One screen, top to bottom: what has no name, on every part of it.
async function checkScreen(
  screenID: string,
  page: () => ScreenPart,
): Promise<string[]> {
  await expect(page()).toBeDisplayed({
    message: `${screenID} is open`,
  });
  const found = new Set(await namelessTappables());
  // Scroll down until Android says the screen can't go further.
  for (;;) {
    const more = await driver.execute("mobile: scrollGesture", {
      elementId: await page().elementId,
      direction: "down",
      percent: 0.8,
    });
    for (const item of await namelessTappables()) found.add(item);
    if (!more) break;
  }
  return [...found].map((item) => `${screenID}: ${item}`);
}

describe("Screen readers in the app", () => {
  it("everything that can be tapped on the main screens has a name TalkBack can read", async () => {
    expected(
      "on Home, Pay, Send money, Cards, Practice, More and Profile, no tappable element is without a label or text",
    );
    const customer = await step("sign up a customer of this test's own", () =>
      signUpCustomer(),
    );
    await signInOnPhone(customer, uniqueRunKey("mobile-a11y"));

    // Each screen, opened the way a person opens it.
    const nameless: string[] = [];
    const screens: [string, () => ScreenPart, () => Promise<void>][] = [
      ["home-page", () => home.page, () => tabs.home.click()],
      ["pay-page", () => pay.page, () => tabs.pay.click()],
      // Pay was scrolled to its end: up to Send money's line.
      [
        "transfer-page",
        () => transfer.page,
        async () => (await scrollTo(pay.transfer, "up")).click(),
      ],
      ["cards-page", () => cards.page, () => tabs.cards.click()],
      ["practice-page", () => practice.page, () => tabs.practice.click()],
      // Profile first, from the top of More, then Back to More, which is
      // checked last: once More is scrolled to its end, a fling back up can
      // carry Profile's line away from under the tap (found 2026-12-14).
      ["profile-page", () => profile.page, () => tabs.openMore("profile")],
      ["more-page", () => more.page, () => driver.back()],
    ];
    for (const [screenID, page, open] of screens) {
      await step(`${screenID}: every tappable thing has a name`, async () => {
        await open();
        nameless.push(...(await checkScreen(screenID, page)));
      });
    }
    fact("screens", screens.length);
    fact("nameless", nameless.length ? nameless : "none");
    expect(nameless).toEqual([]);
  });
});
