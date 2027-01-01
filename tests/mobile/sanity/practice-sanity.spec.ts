// Sanity for the practice screens of the bank's phone app: Practice and Practice
// progress.
//
// Every button, switch, choice and link is pressed, and each does what it says. A
// refusal is never here: those are in tests/mobile/functional/negative.

// The bank's side; looking at a screen; the result block; signing in and the way to
// a screen; the screens.
import { scrollTo } from "../../../framework/mobile/android";
import { bugFlags } from "../../../framework/mobile/bankApi";
import { choose, isOpen } from "../../../framework/mobile/look";
import { expected, step } from "../../../framework/mobile/resultBlock";
import { openFromMore, signedIn } from "../../../framework/mobile/steps";
import { PracticePage } from "../../../framework/mobile/pom/practice/PracticePage";
import { ProgressPage } from "../../../framework/mobile/pom/practice/ProgressPage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";

// The screens, found by their testIDs.
const practice = new PracticePage();
const progress = new ProgressPage();
const tabs = new Tabs();

describe("Sanity: practice in the phone app", () => {
  it("Practice: a bug on, On now, its hint, and Turn all off", async () => {
    expected(
      "the first bug's switch makes 1 on; On now lists it alone; its line shows and hides the hint; Turn all off leaves none, and All lists them again",
    );
    const [first, second, ...rest] = await bugFlags();
    const total = rest.length + 2;
    await signedIn("mobile-sanity-practice");
    await tabs.practice.click();
    await isOpen("Practice", practice);
    const isOn = (count: number) =>
      expect(practice.count).toHaveText(`${count} of ${total} on`, {
        message: `${count} on`,
      });
    await step("switch the first bug on", async () => {
      await isOn(0);
      await (await scrollTo(practice.toggle(first))).click();
      await (await scrollTo(practice.count, "up")).waitForDisplayed();
      await isOn(1);
    });
    await step("On now lists it alone", async () => {
      await choose("On now", practice.filter("on"));
      await expect(practice.bug(first)).toBeDisplayed({
        message: "the bug that is on is listed",
      });
      await expect(practice.bug(second)).not.toBeExisting({
        message: "a bug that is off is not",
      });
    });
    await step("its line shows the hint, then hides it", async () => {
      await practice.bug(first).click();
      await expect(practice.hint(first)).toBeDisplayed({
        message: "the hint shows",
      });
      await practice.bug(first).click();
      await practice.hint(first).waitForExist({
        reverse: true,
        timeoutMsg: "the hint stayed",
      });
    });
    await step(
      "Turn all off leaves none, and All lists them again",
      async () => {
        await practice.allOff.click();
        await isOn(0);
        await expect(practice.noneOn).toBeDisplayed({
          message: "On now says that no bug is on",
        });
        await choose("All", practice.filter("all"));
        await expect(practice.bug(second)).toBeDisplayed({
          message: "every bug is listed again",
        });
      },
    );
  });

  it("Practice progress: mark one found, the three lists, its hint, and Start over", async () => {
    expected(
      "marking the first bug makes 1 found and takes it off To find; Found lists it with its hint; All lists them all; Start over leaves none",
    );
    const [first, second, ...rest] = await bugFlags();
    const total = rest.length + 2;
    await signedIn("mobile-sanity-progress");
    await openFromMore("progress");
    await isOpen("Practice progress", progress);
    const found = (count: number) =>
      expect(progress.count).toHaveText(`${count} of ${total} found`, {
        message: `${count} found`,
      });
    await step("mark the first bug found", async () => {
      await found(0);
      await progress.mark(first).click();
      await found(1);
      await expect(progress.row(first)).not.toBeExisting({
        message: "it is no longer to be found",
      });
    });
    await step("All lists it with the others", async () => {
      await choose("All", progress.tab("all"));
      for (const flag of [first, second]) {
        await expect(progress.row(flag)).toBeDisplayed({
          message: `${flag} is listed`,
        });
      }
    });
    await step("Found lists it alone, with its hint", async () => {
      await choose("Found", progress.tab("found"));
      await expect(progress.row(second)).not.toBeExisting({
        message: "a bug that was not found is not listed",
      });
      await progress.row(first).click();
      await expect(progress.hint(first)).toBeDisplayed({
        message: "its hint shows",
      });
    });
    await step("Start over leaves none", async () => {
      await progress.startOver.click();
      await found(0);
      await expect(progress.empty).toBeDisplayed({
        message: "nothing is found yet",
      });
    });
  });
});
