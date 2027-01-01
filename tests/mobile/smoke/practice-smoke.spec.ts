// Smoke for the practice screens of the bank's phone app: Practice and Practice
// progress each open with every part in its place.
//
// Nothing is pressed but what opens the next screen: what the buttons do is in
// tests/mobile/sanity/practice-sanity.spec.ts.

// The bank's side; looking at a whole screen; the result block; signing in and the
// way to a screen; the screens.
import { bugFlags } from "../../../framework/mobile/bankApi";
import { seeWhole } from "../../../framework/mobile/look";
import { expected, fact } from "../../../framework/mobile/resultBlock";
import { openFromMore, signedIn } from "../../../framework/mobile/steps";
import { PracticePage } from "../../../framework/mobile/pom/practice/PracticePage";
import { ProgressPage } from "../../../framework/mobile/pom/practice/ProgressPage";
import { Tabs } from "../../../framework/mobile/pom/shell/Tabs";

// The screens, found by their testIDs.
const practice = new PracticePage();
const progress = new ProgressPage();
const tabs = new Tabs();

describe("Smoke: practice in the phone app", () => {
  it("Practice and Practice progress show every part", async () => {
    expected(
      "Practice: how many are on, All and On now, Turn all off, the first and last bug; progress: how many are found, its three lists, the first bug with its mark, Start over; no problem on either",
    );
    const flags = await bugFlags();
    const first = flags[0];
    const last = flags[flags.length - 1];
    fact("planted bugs", flags.length);

    await signedIn("mobile-smoke-practice");
    await tabs.practice.click();
    await seeWhole("Practice", practice, practice.problem, [
      ["how many are on", practice.count],
      ["All", practice.filter("all")],
      ["On now", practice.filter("on")],
      ["Turn all off", practice.allOff],
      ["the first bug", practice.bug(first)],
      ["its switch", practice.toggle(first)],
      ["the last bug", practice.bug(last)],
    ]);

    await openFromMore("progress");
    await seeWhole("Practice progress", progress, progress.problem, [
      ["how many are found", progress.count],
      ["To find", progress.tab("todo")],
      ["Found", progress.tab("found")],
      ["All", progress.tab("all")],
      ["the first bug", progress.row(first)],
      ["its mark", progress.mark(first)],
      ["the last bug", progress.row(last)],
      ["Start over", progress.startOver],
    ]);
  });
});
