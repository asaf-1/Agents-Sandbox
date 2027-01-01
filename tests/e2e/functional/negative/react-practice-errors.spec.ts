// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../../framework/fixtures/resultBlock";
// What the server says is on, turning faults on, and making the page's own
// practice calls fail or wait.
import {
  armFaults,
  failPractice,
  holdPracticeLoads,
  practiceTruth,
} from "../../../../framework/helpers/practice";
// The page objects of the screens used here, shared with the other tests.
import { PracticePage } from "../../../../framework/pom/practice/PracticePage";
import { PracticeProgressPage } from "../../../../framework/pom/practice/PracticeProgressPage";
import { PracticeSwitch } from "../../../../framework/pom/shell/PracticeSwitch";

// Your progress and the top switch when the server doesn't answer
// (web/src/pages/PracticeProgressPage.tsx, which holds the practice state box
// since 2026-11-20, and web/src/components/PracticeSwitch.tsx).
// Before this, a failed load showed "Practice mode is off" and "0 faults" while
// faults were on, a failed press said nothing, and a press on the switch while
// its state was unknown turned every fault on.
//
// Only the page's own calls are failed or held (page.route); the test asks the
// server directly (page.request) for the truth. The faults switched come from
// the server's catalogue, never written here. Safe in the fully parallel
// suite: each browser context is its own visitor with its own run key.

test.describe("Your progress and the switch when the server doesn't answer", () => {
  // A failed first load: an honest message, nothing claims off or 0, the
  // switch is locked; Try again shows the fault that is really on.
  test("a failed first load never says off or 0 faults, and Try again shows the fault that is on", async ({
    page,
  }) => {
    expected(
      "one fault on; its load answered 503 twice: 'Couldn't load your practice settings. Nothing was changed.', no 'Practice mode is off', no '0 faults', the switch locked and 'unknown'; Try again: '1 of N faults are on', the switch '1 on'",
    );
    const practiceProgressPage = new PracticeProgressPage(page);
    const practiceSwitch = new PracticeSwitch(page);
    const { flags, total } =
      await test.step("turn one fault on through the API", async () => {
        const truth = await practiceTruth(page);
        await armFaults(page, [truth.flags[0]]);
        return truth;
      });
    fact("fault on", flags[0]);
    fact("faults", total);

    const failing =
      await test.step("open Your progress while its load fails", async () => {
        const failing = await failPractice(page, "GET");
        await practiceProgressPage.goto();
        await expect(
          practiceProgressPage.loadError,
          "the page says it couldn't load, and that nothing changed",
        ).toContainText(
          "Couldn't load your practice settings. Nothing was changed.",
        );
        return failing;
      });
    fact("loads answered 503", failing.count());

    await test.step("nothing on the page claims off or 0 faults", async () => {
      await expect(
        practiceProgressPage.offMessage,
        "the page never says practice mode is off when it doesn't know",
      ).toHaveCount(0);
      await expect(
        practiceProgressPage.root,
        "no line on the page says 0 faults",
      ).not.toContainText(/\b0 faults/);
      await expect(
        practiceProgressPage.tracker,
        "the dots wait for the list, instead of showing 0 counts",
      ).toHaveCount(0);
      await expect(
        practiceProgressPage.show,
        "the tabs wait for the list, instead of showing (0) counts",
      ).toHaveCount(0);
      await expect(
        practiceSwitch.switchButton,
        "the top switch is locked while its state is unknown",
      ).toBeDisabled();
      await expect(
        practiceSwitch.switchState,
        "the top switch says its state is unknown, not off",
      ).toHaveText("unknown");
    });

    await test.step("press Try again once the server answers", async () => {
      await failing.stop();
      await practiceProgressPage.retryButton.click();
      await expect(
        practiceProgressPage.state,
        "the page shows the one fault that is really on",
      ).toContainText(`1 of ${total} faults are on`);
      await expect(
        practiceProgressPage.loadError,
        "the error is gone once the load works",
      ).toHaveCount(0);
      await expect(
        practiceSwitch.switchState,
        "the top switch shows the real state",
      ).toHaveText("1 on");
    });
  });

  // A refresh that fails after a good answer: the last answer stays, marked
  // not up to date, and the buttons that act on it are locked until Try again.
  test("a failed refresh keeps the last answer, says it is not up to date, and Try again catches up", async ({
    page,
  }) => {
    expected(
      "one fault on and shown; loads then answered 503; a second fault turned on: the page still shows '1 of N faults are on', marked 'Not up to date: the server didn't answer', Turn on and the switch locked; the server has 2 on; Try again: '2 of N faults are on'",
    );
    const practiceProgressPage = new PracticeProgressPage(page);
    const practiceSwitch = new PracticeSwitch(page);
    const { flags, total } =
      await test.step("turn one fault on and open Your progress", async () => {
        const truth = await practiceTruth(page);
        await armFaults(page, [truth.flags[0]]);
        await practiceProgressPage.goto();
        await expect(
          practiceProgressPage.state,
          "the page shows the one fault on",
        ).toContainText(`1 of ${truth.total} faults are on`);
        return truth;
      });
    fact("faults turned on", `${flags[0]}, then ${flags[1]}`);

    const failing =
      await test.step("the server stops answering loads, and a second fault is turned on", async () => {
        const failing = await failPractice(page, "GET");
        await practiceProgressPage.bugToggleButton(flags[1]).click();
        await expect(
          practiceProgressPage.stale,
          "the page says its answer is not up to date",
        ).toContainText("Not up to date: the server didn't answer");
        return failing;
      });
    fact("loads answered 503", failing.count());

    await test.step("the last answer stays, and what acts on it is locked", async () => {
      await expect(
        practiceProgressPage.state,
        "the page keeps its last answer, marked, rather than guessing",
      ).toContainText(`1 of ${total} faults are on`);
      await expect(
        practiceProgressPage.bugToggleButton(flags[2]),
        "Turn on is locked while the list is not up to date",
      ).toBeDisabled();
      await expect(
        practiceSwitch.switchButton,
        "the top switch is locked while its state is not up to date",
      ).toBeDisabled();
    });

    await test.step("the server has both faults on", async () => {
      const truth = await practiceTruth(page);
      fact("server armed", truth.armed.join(", "));
      expect(truth.armed, "the server turned the second fault on").toEqual([
        flags[0],
        flags[1],
      ]);
    });

    await test.step("press Try again once the server answers", async () => {
      await failing.stop();
      await practiceProgressPage.retryButton.click();
      await expect(
        practiceProgressPage.state,
        "the page catches up with the server",
      ).toContainText(`2 of ${total} faults are on`);
      await expect(
        practiceProgressPage.stale,
        "the not-up-to-date mark is gone",
      ).toHaveCount(0);
      await expect(
        practiceProgressPage.bugToggleButton(flags[2]),
        "Turn on works again",
      ).toBeEnabled();
    });
  });

  // A press that tries to turn practice mode on, and fails: a message beside
  // the switch, the switch still off, nothing armed.
  test("a failed press to turn practice mode on shows why and changes nothing", async ({
    page,
  }) => {
    expected(
      "the switch 'off'; its press answered 503: 'Couldn't turn practice mode on. Try again.' beside it, the switch still 'off', the server has none on",
    );
    const practicePage = new PracticePage(page);
    const practiceSwitch = new PracticeSwitch(page);
    await test.step("open the Practice guide with every fault off", async () => {
      await practicePage.goto();
      await expect(
        practiceSwitch.switchState,
        "the switch starts off",
      ).toHaveText("off");
    });

    const failing =
      await test.step("press the switch while the server doesn't answer", async () => {
        const failing = await failPractice(page, "POST");
        await practiceSwitch.switchButton.click();
        await expect(
          practiceSwitch.switchError,
          "a message beside the switch says the press failed",
        ).toHaveText("Couldn't turn practice mode on. Try again.");
        return failing;
      });
    fact("presses answered 503", failing.count());

    await test.step("the switch keeps its confirmed state, and nothing changed", async () => {
      await expect(
        practiceSwitch.switchState,
        "the switch still says off",
      ).toHaveText("off");
      await expect(
        practiceSwitch.switchButton,
        "the switch can be pressed again",
      ).toBeEnabled();
      const truth = await practiceTruth(page);
      fact("server armed", truth.armed.length);
      expect(truth.armed, "the server has no fault on").toEqual([]);
    });
  });

  // A press that tries to turn the faults off, and fails: a message beside
  // the switch, the switch still on, the fault still armed.
  test("a failed press to turn practice mode off shows why and changes nothing", async ({
    page,
  }) => {
    expected(
      "one fault on, the switch '1 on'; its press answered 503: 'Couldn't turn practice mode off. Try again.' beside it, the switch still '1 on', the server still has that fault on",
    );
    const practiceSwitch = new PracticeSwitch(page);
    const flag =
      await test.step("turn one fault on and open the home page", async () => {
        const truth = await practiceTruth(page);
        await armFaults(page, [truth.flags[0]]);
        await page.goto("/app");
        await expect(
          practiceSwitch.switchState,
          "the switch says one fault is on",
        ).toHaveText("1 on");
        return truth.flags[0];
      });
    fact("fault on", flag);

    const failing =
      await test.step("press the switch while the server doesn't answer", async () => {
        const failing = await failPractice(page, "POST");
        await practiceSwitch.switchButton.click();
        await expect(
          practiceSwitch.switchError,
          "a message beside the switch says the press failed",
        ).toHaveText("Couldn't turn practice mode off. Try again.");
        return failing;
      });
    fact("presses answered 503", failing.count());

    await test.step("the switch keeps its confirmed state, and nothing changed", async () => {
      await expect(
        practiceSwitch.switchState,
        "the switch still says one fault is on",
      ).toHaveText("1 on");
      const truth = await practiceTruth(page);
      fact("server armed", truth.armed.join(", "));
      expect(truth.armed, "the server still has the fault on").toEqual([flag]);
    });
  });

  // A slow answer: the page and the switch say they are checking, never off,
  // and show the real state once it arrives.
  test("a slow answer shows checking on the page and the switch, never a false off", async ({
    page,
  }) => {
    expected(
      "the load held: the state box 'Checking your practice settings', no 'Practice mode is off', the switch 'checking' and locked; released: 'Practice mode is off', the switch 'off'",
    );
    const practiceProgressPage = new PracticeProgressPage(page);
    const practiceSwitch = new PracticeSwitch(page);
    const hold =
      await test.step("open Your progress while its load waits", async () => {
        const hold = await holdPracticeLoads(page);
        await practiceProgressPage.goto();
        await expect(
          practiceProgressPage.state,
          "the state box says it is checking",
        ).toContainText("Checking your practice settings");
        return hold;
      });

    await test.step("nothing says off while the answer is on its way", async () => {
      await expect(
        practiceProgressPage.offMessage,
        "the page never says off before it knows",
      ).toHaveCount(0);
      await expect(
        practiceSwitch.switchState,
        "the switch says it is checking, not off",
      ).toHaveText("checking");
      await expect(
        practiceSwitch.switchButton,
        "the switch is locked while it checks",
      ).toBeDisabled();
    });

    await test.step("the answer arrives", async () => {
      await hold.release();
      await expect(
        practiceProgressPage.state,
        "the page shows the real state, off for a new visitor",
      ).toContainText("Practice mode is off");
      await expect(
        practiceSwitch.switchState,
        "the switch shows the real state",
      ).toHaveText("off");
    });
  });
});
