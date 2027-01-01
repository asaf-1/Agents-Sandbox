// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";
// The runner's API.
import { RunnerApi } from "../../../framework/runner/RunnerApi";

// A run that went red because GitHub's machine broke is not a test failure.
// GitHub says "failure" for both, so the runner looks inside each failed run.
// Until 2026-12-20 only Reports did; History and the Dashboard said "Failed",
// and the screens disagreed. The stub's starter runs hold two such runs, and
// nothing here changes a run.

// One run, as the runner lists it, and Reports' own line for the same run.
type Run = { id: number; outcome: string; outcomePrecise: boolean };
type Point = { runId: number; outcome: string };

test("History, the Dashboard and Reports say the same thing about every run", async ({
  request,
}) => {
  expected(
    "every finished run has one outcome on all three; a broken pipeline is never 'failed'",
  );

  const api = new RunnerApi(request);

  // All three at once, the way a page opening asks for them.
  const [list, dashboard, report] = await Promise.all([
    api.listRuns({ query: "?limit=50" }).then((answer) => answer.json()),
    api.getDashboard().then((answer) => answer.json()),
    api.getReport({ query: "?window=14d" }).then((answer) => answer.json()),
  ]);
  const listed = new Map<number, Run>(
    (list.runs as Run[]).map((run) => [run.id, run]),
  );

  // Run by run, only the ones in both answers: another test may start one
  // between the two.
  const both = (report.series as Point[]).filter((point) => {
    const run = listed.get(point.runId);
    return run && !["running", "queued"].includes(run.outcome);
  });
  fact("runs compared", both.length);
  expect(both.length, "there are finished runs to compare").toBeGreaterThan(10);
  for (const point of both) {
    expect(
      listed.get(point.runId)?.outcome,
      `run ${point.runId}: History says what Reports says`,
    ).toBe(point.outcome);
  }

  // The broken pipelines are there to be seen, on History and in the
  // Dashboard's count, and no failure is still a guess.
  const broken = (list.runs as Run[]).filter((run) => run.outcome === "infra");
  fact("pipeline problems", broken.map((run) => run.id).join(", "));
  expect(broken.length, "the stub's broken pipelines").toBeGreaterThan(0);
  expect(
    dashboard.stats.infra,
    "the Dashboard counts them apart from test failures",
  ).toBeGreaterThan(0);
  expect(
    (list.runs as Run[]).filter(
      (run) => run.outcome === "failed" && !run.outcomePrecise,
    ),
    "every 'failed' was looked into",
  ).toHaveLength(0);
});
