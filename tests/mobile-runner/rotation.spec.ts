// Turning the phone in the test runner's app (Part 3 of
// md/plans/runner-app-plan.md): what was typed stays when the phone turns
// sideways and back, in the run form and in every search box.

// Scrolling; the app on a runner of the test's own; the result block; the
// screens.
import { scrollTo } from "../../framework/mobile/android";
import {
  openRunner,
  pressLine,
  signInToRunner,
} from "../../framework/mobile/runnerApp";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../framework/mobile/resultBlock";
import {
  LogScreen,
  RunScreen,
  RunSheet,
  RunViewScreen,
} from "../../framework/mobile/runnerScreens/RunScreens";
import { RunnerTabs } from "../../framework/mobile/runnerScreens/RunnerTabs";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const run = new RunScreen();
const sheet = new RunSheet();
const log = new LogScreen();
const view = new RunViewScreen();

// Turns the phone, and waits until the app is really drawn that way: its screen
// is wider than it is high, or the other way round.
async function turn(way: "LANDSCAPE" | "PORTRAIT"): Promise<void> {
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

// Checks the same thing upright, sideways and upright again. The phone is
// always put back upright.
async function turned(what: string, check: () => Promise<unknown>) {
  await check();
  try {
    await step(`turn the phone sideways: ${what}`, async () => {
      await turn("LANDSCAPE");
      await check();
    });
  } finally {
    await driver.setOrientation("PORTRAIT");
  }
  await step(`turn it back upright: ${what}`, async () => {
    await turn("PORTRAIT");
    await check();
  });
}

describe("Turning the phone in the Test Runner app", () => {
  it("the run form keeps the address, the choice and the reason that were entered", async () => {
    expected(
      "the target URL and the number of shards in Run options, then the reason on the Sanity Test sheet, are the same sideways and upright again",
    );
    const runner = await openRunner();
    await signInToRunner(await runner.api.signUp("phone-user"));
    const address = "https://staging.example.com";
    const reason = "turning the phone";

    await step("open Run options, type an address, pick 4 shards", async () => {
      await tabs.open("run");
      await pressLine("options-open");
      await $("id=option-target-url").setValue(address);
      await pressLine("option-shards");
      await $("id=option-shards-4").click();
    });
    await turned("the options are kept", async () => {
      await expect(await scrollTo("option-target-url", "up")).toHaveText(
        address,
        { message: "the address typed is still there" },
      );
      await expect(await scrollTo("option-shards-value")).toHaveText("4", {
        message: "the number of shards picked is still there",
      });
    });

    await step("open Sanity Test's sheet and type a reason", async () => {
      await driver.back();
      await tabs.open("dashboard");
      await pressLine("flow-group-sanity");
      await sheet.reason.setValue(reason);
    });
    await turned("the sheet is kept", async () => {
      await expect(await scrollTo("run-confirm-where", "up")).toHaveText(
        address,
        { message: "the sheet says the run goes to the address typed" },
      );
      await expect(await scrollTo("run-confirm-reason")).toHaveText(reason, {
        message: "the reason typed is still there",
      });
    });
    await step("press Not now; nothing was started", async () => {
      await sheet.notNow.click();
      await expect(tabs.panel("dashboard")).toBeDisplayed({
        message: "Not now closes the sheet",
      });
    });
    fact("runs started", runner.relay.count("POST", "/api/runs"));
    expectSame(
      runner.relay.count("POST", "/api/runs"),
      0,
      "turning the phone and Not now started no run",
    );
  });

  it("the typed search stays on Run, History and Console output, with what it found", async () => {
    expected(
      "on each of the three screens the word typed and the number of matches are the same sideways and upright again",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    const past = await runner.api.pastRun(user, "group-sanity", "passed");
    await signInToRunner(user);

    // A word typed in a search box, and the line that says what it found.
    const searchStays = async (box: string, word: string, count: string) => {
      await $(`id=${box}`).setValue(word);
      await expect($(`id=${count}`)).toBeDisplayed({
        message: "the search says what it found",
      });
      const found = await $(`id=${count}`).getText();
      fact(box, `"${word}": ${found}`);
      await turned(`"${word}" is kept in ${box}`, async () => {
        await expect(await scrollTo(box, "up")).toHaveText(word, {
          message: `the word typed in ${box} is still there`,
        });
        await expect(await scrollTo(count)).toHaveText(found, {
          message: "and it still finds the same",
        });
      });
    };
    await tabs.open("run");
    await searchStays("flow-filter", "group-smoke", "flow-count");
    await expect(run.flow("group-smoke")).toBeDisplayed({
      message: "the suite it found is on the screen",
    });
    await tabs.open("history");
    await searchStays("history-search", "sanity", "history-count");
    await step(`open run #${past.runNumber}'s console output`, async () => {
      await pressLine(`run-${past.runNumber}`);
      await view.resultsDrawn();
      await pressLine("log-open");
      await log.job.waitForDisplayed();
    });
    await searchStays("log-find", "result", "log-found");
  });
});
