// Searching the two lists of the test runner's phone app (Part 3 of
// md/plans/runner-app-plan.md), and clearing a search that found nothing. On
// 2026-12-19 that crashed the app: Android removed lines that were out of sight
// and could not put them back when the whole list returned.

// Android's own parts; the app on a runner of the test's own; the result block; the
// screens, and the steps shared with other tests.
import {
  openRunner,
  runnerInFront,
  signInToRunner,
} from "../../../../framework/mobile/runnerApp";
import {
  expected,
  expectSame,
  fact,
  step,
} from "../../../../framework/mobile/resultBlock";
import { RunnerTabs } from "../../../../framework/mobile/runner/pom/shell/RunnerTabs";
import { RunPage } from "../../../../framework/mobile/runner/pom/RunPage";
import { HistoryPage } from "../../../../framework/mobile/runner/pom/HistoryPage";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const run = new RunPage();
const history = new HistoryPage();

// A word nothing is called.
const NOTHING = "zzz-nothing";

describe("Searching in the Test Runner app", () => {
  it("on Run a search shows what it found, and clearing one with no matches brings the whole list back", async () => {
    expected(
      "'group-smoke' finds 1 of all the suites, already open; a word nothing has says so; Clear the search shows every category again and the app is still open",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    const { flows } = await runner.api.read<{
      flows: { kind: string; category: string }[];
    }>(user, "/api/flows");
    const suites = flows.filter((flow) => flow.kind === "group");
    const categories = [...new Set(suites.map((suite) => suite.category))];
    fact("suites", `${suites.length} in ${categories.length} categories`);

    await signInToRunner(user);
    await tabs.open("run");
    await step("search for one suite", async () => {
      await run.search.setValue("group-smoke");
      await expect(run.found).toHaveText(`1 of ${suites.length} suites`, {
        message: "the search says how many it found",
      });
      await expect(run.flow("group-smoke")).toBeDisplayed({
        message: "what it found is shown already open",
      });
    });
    await step("search for something that is not there", async () => {
      await run.search.setValue(NOTHING);
      await expect(run.nothing).toHaveText(`No suites match “${NOTHING}”.`, {
        message: "the list says nothing matches",
      });
    });
    await step("press Clear the search; the list is back", async () => {
      await run.clearSearch.click();
      for (const category of categories) {
        await expect(run.category(category)).toBeExisting({
          message: `${category} is back in the list`,
        });
      }
      expectSame(
        await runnerInFront(),
        true,
        "the app is still open after clearing the search",
      );
    });
  });

  it("on History clearing a search with no matches brings every run back", async () => {
    expected(
      "a word nothing has says 'No runs match.'; Clear the filters shows the runner's whole list again, and the app is still open",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    const runs = await runner.api.runs(user);
    await signInToRunner(user);
    await tabs.open("history");
    await step("search for something that is not there", async () => {
      await history.search.setValue(NOTHING);
      await expect(history.nothing).toHaveText("No runs match.", {
        message: "the list says nothing matches",
      });
      await expect(history.count).toHaveText(`0 of ${runs.length} runs`, {
        message: "and how many there are in all",
      });
    });
    await step("press Clear the filters; every run is back", async () => {
      await history.clear.click();
      await expect(history.count).toHaveText(
        `${runs.length} runs, newest first`,
        {
          message: "the whole list is back",
        },
      );
      await expect(history.run(runs[0].runNumber)).toBeDisplayed({
        message: "the newest run is on top",
      });
      expectSame(
        await runnerInFront(),
        true,
        "the app is still open after clearing the search",
      );
    });
  });
});
