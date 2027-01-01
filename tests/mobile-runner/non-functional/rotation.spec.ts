// Turning the phone in the test runner's app (Part 3 of
// md/plans/runner-app-plan.md): what was typed stays when the phone turns
// sideways and back, in the run form and in every search box.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import {
  press,
  scrollTo,
  testIDOf,
  turnPhone,
} from "../../../framework/mobile/android";
import type { AnyPage } from "../../../framework/mobile/look";
import {
  openRunner,
  signInToRunner,
} from "../../../framework/mobile/runnerApp";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { RunSheet } from "../../../framework/mobile/runner/pom/shell/RunSheet";
import { DashboardPage } from "../../../framework/mobile/runner/pom/DashboardPage";
import { RunPage } from "../../../framework/mobile/runner/pom/RunPage";
import { OptionsPage } from "../../../framework/mobile/runner/pom/OptionsPage";
import { HistoryPage } from "../../../framework/mobile/runner/pom/HistoryPage";
import { RunViewPage } from "../../../framework/mobile/runner/pom/RunViewPage";
import { LogPage } from "../../../framework/mobile/runner/pom/LogPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const sheet = new RunSheet();
const dashboard = new DashboardPage();
const run = new RunPage();
const options = new OptionsPage();
const history = new HistoryPage();
const view = new RunViewPage();
const log = new LogPage();

// Something on the screen.
type Shown = AnyPage["page"];

// Checks the same thing upright, sideways and upright again. The phone is
// always put back upright.
async function turned(what: string, check: () => Promise<unknown>) {
  await check();
  try {
    await step(`turn the phone sideways: ${what}`, async () => {
      await turnPhone("LANDSCAPE");
      await check();
    });
  } finally {
    await driver.setOrientation("PORTRAIT");
  }
  await step(`turn it back upright: ${what}`, async () => {
    await turnPhone("PORTRAIT");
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
      await press(run.options);
      await options.targetUrl.setValue(address);
      await options.shards.pick("4");
    });
    await turned("the options are kept", async () => {
      await expect(await scrollTo(options.targetUrl, "up")).toHaveText(
        address,
        { message: "the address typed is still there" },
      );
      await expect(await scrollTo(options.shards.value)).toHaveText("4", {
        message: "the number of shards picked is still there",
      });
    });

    await step("open Sanity Test's sheet and type a reason", async () => {
      await driver.back();
      await tabs.open("dashboard");
      await press(dashboard.suite("group-sanity"));
      await sheet.reason.setValue(reason);
    });
    await turned("the sheet is kept", async () => {
      await expect(await scrollTo(sheet.where, "up")).toHaveText(address, {
        message: "the sheet says the run goes to the address typed",
      });
      await expect(await scrollTo(sheet.reason)).toHaveText(reason, {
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
    const searchStays = async (
      search: () => Shown,
      word: string,
      count: () => Shown,
    ) => {
      const box = await testIDOf(search());
      await search().setValue(word);
      await expect(count()).toBeDisplayed({
        message: "the search says what it found",
      });
      const found = await count().getText();
      fact(box, `"${word}": ${found}`);
      await turned(`"${word}" is kept in ${box}`, async () => {
        await expect(await scrollTo(search(), "up")).toHaveText(word, {
          message: `the word typed in ${box} is still there`,
        });
        await expect(await scrollTo(count())).toHaveText(found, {
          message: "and it still finds the same",
        });
      });
    };
    await tabs.open("run");
    await searchStays(
      () => run.search,
      "group-smoke",
      () => run.found,
    );
    await expect(run.flow("group-smoke")).toBeDisplayed({
      message: "the suite it found is on the screen",
    });
    await tabs.open("history");
    await searchStays(
      () => history.search,
      "sanity",
      () => history.count,
    );
    await step(`open run #${past.runNumber}'s console output`, async () => {
      await press(history.run(past.runNumber));
      await view.resultsDrawn();
      await press(view.output);
      await log.job.value.waitForDisplayed();
    });
    await searchStays(
      () => log.search,
      "result",
      () => log.found,
    );
  });
});
