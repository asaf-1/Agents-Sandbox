// Node's file and path tools, and require for the runner's CommonJS module.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";

// The guard on the runner's start code (2026-12-08) and on the room left in
// the Remote Test Runner's form. The runner sends `start_code` with every
// start; .github/workflows/remote-test-runner.yml writes it into run-name as
// "<flow> · #<code> · requested by <name>"; test-runner/src/github.js finds
// its run by that code, and the fake GitHub (github-stub.js) names runs the
// same way. If any one of the four drifts, two starts can be handed the same
// run again, so each is checked here. tests/runner/api/runner-start-codes.spec.ts
// proves the behaviour with 13 starts at once.
//
// GitHub allows at most 25 inputs on a workflow_dispatch form (10 until
// 2025-12-04). This guard fails at 20, so there is warning and room to plan
// before a new input could be refused. Offline: it reads files.

// The repository root, three folders up from this file.
const ROOT = path.resolve(__dirname, "..", "..", "..");
// A file's text, from the root.
const read = (rel: string) => fs.readFileSync(path.join(ROOT, rel), "utf8");
// The runner's title reader (CommonJS).
const runnerRequire = createRequire(path.join(ROOT, "test-runner", "x.js"));
const { parseRunTitle } = runnerRequire("./src/reports.js") as {
  parseRunTitle: (title: string) => { flowId: string; requester: string };
};

// GitHub's cap on a workflow_dispatch form, and where this guard stops.
const GITHUB_CAP = 25;
const GUARD_AT = 20;

// The input names declared under one trigger of the workflow: from the
// trigger's line to the line that ends its inputs (`end`, written exactly as
// it stands, indent included), never past it.
function inputsOf(workflow: string, trigger: string, end: string): string[] {
  const after = workflow.split(`\n  ${trigger}:`)[1];
  if (!after || !after.includes(`\n${end}`)) return [];
  const section = after.split(`\n${end}`)[0];
  // Any name GitHub allows: letters, digits, _ and -.
  return [...section.matchAll(/^ {6}([A-Za-z0-9_-]+):\s*$/gm)].map((m) => m[1]);
}

test.describe("The runner's start code", () => {
  // Room in the form, before GitHub's cap.
  test("the Remote Test Runner form stays well under GitHub's 25 inputs", () => {
    expected(
      `remote-test-runner.yml's workflow_dispatch declares at most ${GUARD_AT} inputs (GitHub refuses more than ${GITHUB_CAP})`,
    );
    const workflow = read(".github/workflows/remote-test-runner.yml");
    const inputs = inputsOf(
      workflow,
      "workflow_dispatch",
      "  repository_dispatch:",
    );
    fact("inputs", `${inputs.length} of ${GITHUB_CAP}: ${inputs.join(", ")}`);
    expect(inputs.length, "the inputs are found").toBeGreaterThan(5);
    expect(
      inputs.length,
      `${inputs.length} of GitHub's ${GITHUB_CAP} inputs: plan before adding more (fold related inputs into one, or move a setting into pipeline.config.json)`,
    ).toBeLessThanOrEqual(GUARD_AT);
  });

  // The four places agree on the code.
  test("the workflow, the runner and the fake GitHub agree on the start code", () => {
    expected(
      "start_code is declared for workflow_dispatch and workflow_call; run-name writes ' · #<code>' between the flow and the requester; the runner sends it and matches on it; the fake GitHub names runs the same way; the title reader still finds the flow and the requester",
    );
    const workflow = read(".github/workflows/remote-test-runner.yml");
    expect(
      inputsOf(workflow, "workflow_dispatch", "  repository_dispatch:"),
      "workflow_dispatch declares start_code",
    ).toContain("start_code");
    expect(
      inputsOf(workflow, "workflow_call", "    outputs:"),
      "workflow_call declares start_code",
    ).toContain("start_code");

    // run-name: the flow, then the code, then the requester.
    const runName =
      workflow.split("\nrun-name: >-\n")[1]?.split("\n\n")[0] ?? "";
    fact("run-name", runName);
    const flowAt = runName.indexOf("inputs.flow_override");
    const codeAt = runName.indexOf(
      "inputs.start_code && format(' · #{0}', inputs.start_code)",
    );
    const requesterAt = runName.indexOf("requested by {0}");
    expect(codeAt, "run-name writes the code").toBeGreaterThan(-1);
    expect(flowAt, "the flow comes first").toBeLessThan(codeAt);
    expect(codeAt, "the requester comes last").toBeLessThan(requesterAt);

    // The runner sends a fresh code and finds its run by it.
    const runner = read("test-runner/src/github.js");
    expect(runner, "a new code for every start").toContain(
      "inputs.start_code = startCode;",
    );
    expect(runner, "the run is found by its code").toContain(
      "candidates.find(codedForUs)",
    );

    // The fake GitHub writes the same title.
    const stub = read("test-runner/src/github-stub.js");
    expect(stub, "the fake GitHub puts the code in the title").toContain(
      "`${record.flowId}${code} · ${who}`",
    );

    // The title reader is unchanged by the code in the middle.
    const parsed = parseRunTitle(
      "group-smoke · #a1b2c3d4 · requested by asaf-1",
    );
    fact("parsed", parsed);
    expect(parsed, "flow and requester still read").toEqual({
      flowId: "group-smoke",
      requester: "asaf-1",
    });
  });
});
