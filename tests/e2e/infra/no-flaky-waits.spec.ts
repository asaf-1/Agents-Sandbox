// Node's file and path tools.
import fs from "node:fs";
import path from "node:path";
// Playwright's test tools, with the [RESULT] block printed after every test.
import {
  expect,
  expected,
  fact,
  test,
} from "../../../framework/fixtures/resultBlock";

// The guard on the user's iron rule of 2026-12-13: "never ... use anything
// that can flak a tests like sleep, networkidle, force clicks". Every test,
// helper and script file is read (TypeScript, JavaScript, Python and
// PowerShell, comments left out), and each of these fails the run:
//
// - a fixed wait: waitForTimeout(...), a promise that resolves on a timer
//   (setTimeout(resolve, ...)), a sleep() of the file's own, time.sleep(...),
//   Start-Sleep. Wait for the real thing instead: a visible element
//   (expect(...).toBeVisible()), an answer (waitForResponse), a program's
//   ready line (framework/helpers/processReady.ts, scripts/ready-line.js), a
//   page's data (framework/helpers/pageLoaded.ts);
// - a network-quiet guess: waitForLoadState("networkidle") or
//   waitUntil: "networkidle";
// - a forced action: click({ force: true }) and the like, which skips the
//   very checks that catch a covered or disabled button.
//
// A deadline is fine (a timer that only ends a wait which is woken by the
// real event), and so is k6's sleep(), a pretend person's pause between
// clicks that shapes the load. Offline: it reads files, in under a second.

// The repository root, three folders up from this file.
const ROOT = path.resolve(__dirname, "..", "..", "..");
// This file, which spells out every pattern it looks for.
const SELF = "tests/e2e/infra/no-flaky-waits.spec.ts";

// The folders read: tests, the framework the tests use, the scripts, and the
// GitHub workflows that start the site and run the tests (since 2026-12-14).
const FOLDERS = ["tests", "framework", "scripts", ".github/workflows"];

// The waits left on purpose, each with why. Each one is a script, never a
// test, and waits on something outside that sends no event. The check below
// also fails when a file listed here no longer needs its line, so the list
// can't go stale.
const ALLOWED: { file: string; rule: string; why: string }[] = [
  {
    file: "scripts/infra-versions.js",
    rule: "waits a fixed time",
    why: "a growing pause before asking a release site again after it refused (rate limit)",
  },
  {
    file: "scripts/k8s-test.js",
    rule: "waits a fixed time",
    why: "the Kubernetes canary's Insights probe gives a new cluster's traffic rules a moment; changing it needs a timed canary run first (CLAUDE.md), on Asaf's word",
  },
  {
    file: "scripts/neon-branch.js",
    rule: "waits a fixed time",
    why: "asks Neon's API whether a new database branch is ready; Neon sends no event",
  },
  {
    file: "scripts/media/record.js",
    rule: "waits a fixed time",
    why: "paces a screen recording of k9s (a terminal program has no events) and asks Jaeger's search for a trace (no push); it records the README's pictures, never tests",
  },
  {
    file: "scripts/media/terminal-window.ps1",
    rule: "waits a fixed time",
    why: "lets a window come to the front before a recording types into it",
  },
  {
    file: "scripts/ci/install-playwright-browser.sh",
    rule: "waits a fixed time",
    why: "gives a stuck package installer a moment to stop politely before it is forced to",
  },
  {
    file: ".github/workflows/post-merge-canary.yml",
    rule: "waits a fixed time",
    why: "a growing pause before building the image again after Docker Hub refused (rate limit)",
  },
  {
    file: ".github/workflows/k8s-canary.yml",
    rule: "waits a fixed time",
    why: "a growing pause before building the image again after Docker Hub refused (rate limit)",
  },
  {
    file: ".github/workflows/dependabot-auto-merge.yml",
    rule: "waits a fixed time",
    why: "asks GitHub for the id of the canary run it just started; GitHub sends no event",
  },
];

// Every file under a folder, at any depth, as a path from the root.
function filesUnder(dir: string): string[] {
  return fs
    .readdirSync(path.join(ROOT, dir), { withFileTypes: true })
    .flatMap((entry) => {
      const rel = `${dir}/${entry.name}`;
      if (entry.isDirectory()) {
        return ["node_modules", "__pycache__", ".appium"].includes(entry.name)
          ? []
          : filesUnder(rel);
      }
      return [rel];
    });
}

// A file's text without its comments, so a note that names a pattern (as
// this one does) is never mistaken for code.
function code(source: string, file: string): string {
  const marker = /\.(py|ps1|sh|ya?ml)$/.test(file) ? "#" : "//";
  return source
    .split("\n")
    .filter((line) => !line.trim().startsWith(marker))
    .join("\n");
}

// Each rule: its name, and the patterns that break it.
const RULES: { name: string; patterns: RegExp[] }[] = [
  {
    name: "waits a fixed time",
    patterns: [
      /\bwaitForTimeout\(/,
      /setTimeout\(\s*(resolve|res|r|done)\s*,/,
      /\bfunction\s+sleep\s*\(/,
      /\bconst\s+sleep\s*=/,
      /\btime\.sleep\(/,
      /\bStart-Sleep\b/i,
    ],
  },
  {
    name: "waits for network quiet (networkidle)",
    patterns: [/["']networkidle["']/],
  },
  {
    name: "forces an action past Playwright's checks",
    patterns: [
      /\.(click|dblclick|check|uncheck|setChecked|fill|hover|tap|press|type|selectOption|dragTo)\([^;]*?\bforce\s*:\s*true/,
    ],
  },
];

// A shell's sleep, in a shell script or a workflow step: sleep 2,
// sleep $(( attempt * 15 )), "|| sleep 5". Read only in those files, where
// it is a command; elsewhere "sleep 600" can be test data (a pretend process
// list in clear-leftovers.spec.ts).
const SHELL_FILE = /\.(sh|ya?ml)$/;
const SHELL_SLEEP = /(^|[\s;&|(])sleep\s+(\d|\$)/m;

// What breaks the rules in one file's text, as the rules' names.
function problems(source: string, file: string): string[] {
  const text = code(source, file);
  return RULES.filter(
    (rule) =>
      rule.patterns.some((pattern) => pattern.test(text)) ||
      (rule.name === RULES[0].name &&
        SHELL_FILE.test(file) &&
        SHELL_SLEEP.test(text)),
  ).map((rule) => rule.name);
}

// The files the rule covers.
function checkedFiles(): string[] {
  return FOLDERS.flatMap(filesUnder).filter(
    (file) => /\.(ts|js|mjs|cjs|py|ps1|sh|ya?ml)$/.test(file) && file !== SELF,
  );
}

test.describe("The iron rule: nothing that can flake a test", () => {
  // The check catches each form, so the real check below can't pass by
  // finding nothing; and what is fine stays fine.
  test("the check finds each kind of flaky wait, and lets real waits through", () => {
    expected(
      "each fixed wait, networkidle and forced action is caught; comments, deadlines, fs.rm's force, k6's sleep and event waits are not",
    );
    const caught: [string, string, string][] = [
      ["await page.waitForTimeout(300);", "x.spec.ts", RULES[0].name],
      [
        "await new Promise((resolve) => setTimeout(resolve, 2000));",
        "x.js",
        RULES[0].name,
      ],
      ["function sleep(ms) { return ms; }", "x.js", RULES[0].name],
      ["const sleep = (ms) => ms;", "x.js", RULES[0].name],
      ["        time.sleep(0.25)", "bank_server.py", RULES[0].name],
      ["    Start-Sleep -Milliseconds 400", "x.ps1", RULES[0].name],
      ["            sleep 2", "x.yml", RULES[0].name],
      ['  [ -n "$id" ] || sleep 5', "x.yml", RULES[0].name],
      ["    sleep $(( attempt * 15 ))", "x.sh", RULES[0].name],
      [
        'await page.waitForLoadState("networkidle");',
        "x.spec.ts",
        RULES[1].name,
      ],
      [
        'await page.goto(url, { waitUntil: "networkidle" });',
        "x.ts",
        RULES[1].name,
      ],
      [
        'await page.getByTestId("pay").click({ force: true });',
        "x.spec.ts",
        RULES[2].name,
      ],
      ["await box.check({\n  force: true,\n});", "x.spec.ts", RULES[2].name],
    ];
    for (const [line, file, rule] of caught) {
      expect(problems(line, file), line).toEqual([rule]);
    }

    const fine: [string, string][] = [
      ['// waitForLoadState("networkidle") guesses; never use it', "x.ts"],
      ["# time.sleep(1) is banned here", "x.py"],
      [
        "          # sleep 2 was here; it waits for the ready line now",
        "x.yml",
      ],
      [
        '  if timeout 30 grep -m1 -q "running at http://" <(tail -n +1 -f --pid="$PID" site.log); then',
        "x.yml",
      ],
      [
        "const deadline = setTimeout(() => finish(new Error('late')), timeoutMs);",
        "x.ts",
      ],
      ["fs.rmSync(dir, { recursive: true, force: true });", "x.js"],
      ["  sleep(1);", "tests/k6/load.js"],
      ['await expect(page.getByTestId("bank-total")).toBeVisible();', "x.ts"],
      [
        "await waitForReadyLine(child, BANK_READY, 60_000, 'the bank');",
        "x.ts",
      ],
    ];
    for (const [line, file] of fine) {
      expect(problems(line, file), line).toEqual([]);
    }
    fact("forms caught", caught.length);
    fact("forms let through", fine.length);
  });

  // Every test, helper and script file keeps the rule, apart from the few
  // listed waits on outside things, each with why.
  test("no test, helper or script waits by the clock, for network quiet, or by force", () => {
    expected(
      "no file under tests/, framework/ or scripts/ breaks the rule, apart from the listed outside waits; each listed file still needs its line",
    );
    const files = checkedFiles();
    const allowed = (file: string, rule: string) =>
      ALLOWED.some((entry) => entry.file === file && entry.rule === rule);
    const broken: string[] = [];
    const stillNeeded = new Set<string>();
    for (const file of files) {
      const source = fs.readFileSync(path.join(ROOT, file), "utf8");
      for (const rule of problems(source, file)) {
        if (allowed(file, rule)) stillNeeded.add(`${file}|${rule}`);
        else broken.push(`${file}: ${rule}`);
      }
    }
    fact("files read", files.length);
    fact(
      "allowed outside waits",
      ALLOWED.map((entry) => `${entry.file}: ${entry.why}`),
    );
    fact("broken", broken);
    expect(
      broken,
      "wait for the real thing (an element, an answer, a ready line, a page's data), never a timer, network quiet or force",
    ).toEqual([]);
    const stale = ALLOWED.filter(
      (entry) => !stillNeeded.has(`${entry.file}|${entry.rule}`),
    ).map((entry) => entry.file);
    expect(stale, "an allowed wait that is gone comes off the list").toEqual(
      [],
    );
  });
});
