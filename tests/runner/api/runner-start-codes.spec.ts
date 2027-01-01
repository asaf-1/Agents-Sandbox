// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test as base,
} from "../../../framework/fixtures/resultBlock";
// A signed-out start, and a reason nobody else uses.
import { SIGNED_OUT, uniqueReason } from "../../../framework/helpers/runner";
// A runner of the test's own, and its owner.
import {
  OWNER,
  ownRunner,
  signInOwner,
  type OwnRunner,
} from "../../../framework/runner/ownRunner";
// The runner's API.
import { RunnerApi } from "../../../framework/runner/RunnerApi";

// Every start gets its own run (2026-12-08). GitHub tells nobody which run a
// dispatch created, so the runner sends a start code of its own, the workflow
// writes it into the run's name ("<flow> · #<code> · requested by <name>"),
// and the runner finds its run by that code (matchDispatchedRun in
// test-runner/src/github.js). Before this, 13 starts of the same suite by one
// account at once got 12 copies of the same run, and the runner's own tests
// (which all start Smoke as one account) took each other's runs.

// How many starts at once: the same number that broke it.
const STARTS = 13;

// A runner of the test's own: 13 more runs on a shared one would push the runs
// that other tests read off its lists.
const test = base.extend<OwnRunner>(ownRunner);
test.use({ storageState: SIGNED_OUT });

// One run as the start answer gives it.
type StartedRun = { id: string | number; displayTitle?: string | null };

test.describe("Start codes", () => {
  // The case that broke: one account, one suite, many starts at the same
  // moment.
  test("13 starts of the same suite at once, by one account, each get their own run", async ({
    request,
  }) => {
    expected(
      "13 Smoke starts sent together by the owner: every answer 202 with a run; 13 different run ids; each run's name is 'group-smoke · #<8 letters or digits> · requested by the-owner', with 13 different codes",
    );
    await signInOwner(request);
    const api = new RunnerApi(request);
    const reason = uniqueReason("start codes");
    const answers = await Promise.all(
      Array.from({ length: STARTS }, (_, i) =>
        api.startRun("group-smoke", `${reason} #${i}`),
      ),
    );

    const runs: StartedRun[] = [];
    for (const answer of answers) {
      expect(answer.status(), await answer.text()).toBe(202);
      const body = (await answer.json()) as { run: StartedRun | null };
      expect(body.run, "the start found its run").not.toBeNull();
      runs.push(body.run!);
    }

    const ids = runs.map((run) => String(run.id));
    const titles = runs.map((run) => String(run.displayTitle));
    fact("run ids", ids);
    fact("titles", titles);
    expect(new Set(ids).size, "13 different runs, none shared").toBe(STARTS);
    for (const title of titles) {
      expect(title, "the run's name carries its start code").toMatch(
        new RegExp(`^group-smoke · #[a-z0-9]{8} · requested by ${OWNER}$`),
      );
    }
    const codes = titles.map((title) => title.split(" · ")[1]);
    expect(new Set(codes).size, "13 different codes").toBe(STARTS);
  });
});
