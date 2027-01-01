// Sanity for Reports and Triage in the Test Runner app: the four filters each
// screen has, a press on a chart, and the lines that open in place.
//
// Everything is pressed, and does what it says.

// A press; the app on a runner of the test's own; looking at a screen; the result
// block; the screens.
import { press, scrollTo } from "../../../framework/mobile/android";
import { isOpen } from "../../../framework/mobile/look";
import { expected, fact, step } from "../../../framework/mobile/resultBlock";
import {
  openRunner,
  signInToRunner,
} from "../../../framework/mobile/runnerApp";
import { ReportsPage } from "../../../framework/mobile/runner/pom/ReportsPage";
import { TriagePage } from "../../../framework/mobile/runner/pom/TriagePage";
import { RunnerTabs } from "../../../framework/mobile/runner/pom/shell/RunnerTabs";

// The screens, found by their testIDs.
const tabs = new RunnerTabs();
const reports = new ReportsPage();
const triage = new TriagePage();

describe("Sanity: Reports and Triage in the Test Runner app", () => {
  it("Reports: each filter changes the numbers, and a press on the chart reads a run out", async () => {
    expected(
      "7 days, End-to-End, sam and Test failures each show as many runs as the runner counts for that choice, and the first choice brings all of them back; a run pressed on the pass-rate chart is read out in words",
    );
    const runner = await openRunner();
    const user = await runner.api.signUp("phone-user");
    await signInToRunner(user);
    await tabs.open("reports");
    await isOpen("Reports", reports);

    // How many runs the runner itself counts for a choice.
    const counted = async (query: string) => {
      const { summary } = await runner.api.read<{ summary: { runs: number } }>(
        user,
        `/api/reports?${query}`,
      );
      return String(summary.runs);
    };
    const all = await counted("window=14d");
    fact("runs in 14 days", all);
    for (const [name, filter, value, first, query] of [
      ["Period", reports.period, "7d", "14d", "window=7d"],
      ["Flow", reports.flow, "group-e2e", "", "window=14d&flow=group-e2e"],
      ["Started by", reports.startedBy, "sam", "", "window=14d&actor=sam"],
      ["Outcome", reports.outcome, "failed", "", "window=14d&outcome=failed"],
    ] as const) {
      await step(`${name}: pick ${value}, then back`, async () => {
        const runs = await counted(query);
        fact(name, `${value}: ${runs} runs`);
        await filter.pick(value);
        await expect(await scrollTo(reports.runs)).toHaveText(runs, {
          message: `${name}: the app shows the runner's own count`,
        });
        await scrollTo(filter.box, "up");
        await filter.pick(first);
        await expect(await scrollTo(reports.runs)).toHaveText(all, {
          message: `${name}: the first choice brings all of them back`,
        });
        await scrollTo(filter.box, "up");
      });
    }
    await step("press a run on the pass-rate chart", async () => {
      await press(reports.passRatePoint(0));
      await expect(await scrollTo(reports.passRateReadout)).toHaveText(
        /% passed$/,
        { message: "the run pressed is read out under the chart" },
      );
    });
  });

  it("Triage: a filter is picked, and a line of each list opens and closes", async () => {
    expected(
      "Last 7 days shows as picked; the first failing test, the first flaky one and the first shared error each open with their detail, and a second press closes it",
    );
    const runner = await openRunner();
    await signInToRunner(await runner.api.signUp("phone-user"));
    await tabs.open("triage");
    await isOpen("Triage", triage);
    await step("pick the last 7 days", async () => {
      await triage.period.pick("7d");
      await expect(triage.period.value).toHaveText("Last 7 days", {
        message: "the period shows what was picked",
      });
    });
    for (const list of ["failing", "flaky", "group"] as const) {
      await step(`the first line of "${list}" opens and closes`, async () => {
        await press(triage.line(list, 0));
        await expect(await scrollTo(triage.detail(list, 0))).toBeDisplayed({
          message: "it opens in place with its detail",
        });
        await press(triage.line(list, 0), "up");
        await expect(triage.detail(list, 0)).not.toBeExisting({
          message: "a second press closes it",
        });
      });
    }
  });
});
