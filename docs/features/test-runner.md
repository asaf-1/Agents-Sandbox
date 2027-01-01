# Remote test runner

[← Back to the README](../../README.md)

<p align="center">
  <img src="../assets/runner.gif" alt="The test runner: signing in, picking a suite, confirming, watching the run and reading which tests failed" width="900" />
</p>
<p align="center">
  <sub>Recorded in stub mode: the screens are real, and the executions are simulated.</sub>
</p>

Enables colleagues to execute the test suites without repository access. Users sign in to a
separate web application, which holds a single fine-grained GitHub token on the server and
dispatches `.github/workflows/remote-test-runner.yml` on their behalf. The repository, the
pipeline and the token are never exposed. An [Android client](test-runner-app.md) is available.

```mermaid
flowchart LR
  colleague["Colleague<br/>user + password"] --> runner["Test runner app<br/>one token, server-side"]
  runner --> gha["GitHub Actions<br/>your pipeline"]
  gha --> tests["512 flows / 980 tests"]
```

<p align="center">
  <img src="../assets/test-runner-dashboard.png" alt="The test runner's dashboard: run counts, and the suites under their headings, with how each went last time" width="900" />
</p>

- **Suite selection.** Three levels: **suites**, one per test type (Smoke, Sanity,
  Regression, API, End-to-End, Seeded Defect…) under five headings:
  Functional, Non-Functional, Performance (k6), AI Agents and Mobile (the
  phone app's tests on an Android emulator, about 20 minutes a run); **pages** for one
  screen or API area of the site; and **single checks** for one block of
  tests. All three are lists of rows under headings. Each
  has a sentence on what it checks — read from the comment at the top of its
  spec — how many tests it holds, about how long it takes, and how it went last
  time. Search narrows any level and says where else a word turns up.
- **Filtering.** Next to the search: the first picks a
  **type** (E2E screens, UI-only, API, Planted faults, Python, Visual,
  Accessibility, Smoke & sanity, Infra, AI agents, Load (k6), Unit) or, on
  pages and single checks, a **part of the bank** (Back office, Cards, Shop &
  orders, Sign-in & security…); the second picks one **heading** of the list
  (Bank screens, Bank API…) and offers only the headings left after the
  first. Each choice shows its count, the counter says "3 of 132 pages", and
  **Clear filters** brings the whole level back when nothing is left.
  UI-only comes from the tests' own `@ui-only` tag, which the catalog
  carries, so a new UI-only spec joins by itself.
- **Confirmation.** Each execution is confirmed with its scope, target, browser, number of
  machines and estimated duration, and an optional reason.
- **Live status.** The run's own page shows Plan, the tests and the report as
  they happen, then which tests failed and the assertion that failed them, the
  files the run left, and the console output one job at a time, with each
  test's `[RESULT]` block under its line. Cancel it while it runs; run it again
  when it is done.
- **Addressable state.** Every screen and every run has its own address
  (`#/history`, `#/reports`, `#/runs/<id>`…), so a refresh, a new tab, a
  shared link or the browser's Back and Forward land on the same screen; a
  signed-out visitor signs in and lands there too. While a run is going, a
  **Running now** line under the tabs names it on every other screen, with how
  long it has been going and an **Open** link back to its page.
- **Python suites.** The Python suite's tests sit under Functional, each right
  after its TypeScript twin, with a small Python icon: **Python API Test**
  after API Test, **Python End-to-End (E2E) Test** after End-to-End. A new
  file in `tests/python/` joins its suite by its name (`_api.py` goes to
  API), and a run sets Python up on the GitHub machine by itself. See
  [UI-only and Python tests](ui-only-and-python-tests.md).
- **Performance suites.** The six k6 stages (Baseline, Load, Stress, Spike, Soak,
  Breakpoint) run on a GitHub machine against a fresh bank started there,
  never a deployed host; a Render address is refused before anything starts.
  The run's `[RESULT]` block, with its speed and its money check, is in the
  run's summary. See [load tests](load-tests.md).
- **Searchable history.** By flow or by person, filtered by outcome. A
  pipeline that broke before the tests ran is shown apart from a test failure.
- **Run correlation.** GitHub doesn't say which run a start
  created, so each start sends a code of its own and the workflow writes it
  into the run's name: `group-smoke · #1a2b3c4d · requested by asaf`. The
  runner opens the run with that code, so two starts of the same suite at the
  same moment, even by the same person, never open the same run. The
  workflow's form uses 11 of the 25 inputs GitHub allows, and a check fails
  at 20 so there is room to plan the next one.
- **Stub mode.** `TR_GITHUB_STUB=1` swaps GitHub for a stub
  inside the runner, so its own 110 tests (`npm run test:runner`, or
  `npm run test:runner:headed` to watch them in Chrome) run without triggering a pipeline. Off
  unless set, and the header says so when it is on.
- **Automatic catalog.** `flow-catalog.yml` regenerates the catalog on every push, so
  a new spec appears in the runner without anyone touching the runner.
- **Persistent accounts.** With `TR_DATABASE_URL` set, accounts and sessions are stored in
  PostgreSQL and survive restarts and deployments on hosts without persistent storage. The
  live runner uses a free Neon database of its own, and only people with an
  invite code can sign up. One account works on the website and in the phone app.
- **Minimal dependencies.** `pg`, the Postgres client, is loaded only
  when a database is set; everything else is CommonJS and `node:` builtins, with
  no build step. The interface shares Sandbox Bank's design system.

<p align="center">
  <img src="../assets/runner-run-page.png" alt="A run's own page: Plan done, the tests failed on one of two machines, and the two failing tests named with their assertion" width="900" />
</p>

## Reports and Triage

<p align="center">
  <img src="../assets/runner-reports.gif" alt="The Reports tab's charts, a flow filter, then the Triage tab with a failing test opened to its similar known problems" width="900" />
</p>

Two tabs that read the last 1, 7 or 14 days of runs and need no database. The
run list and each run's results file are read on request, and a finished run's
results are cached. GitHub keeps a results file for 14 days, which is why 14 is
the longest period.

- **Reports.** Runs passed, tests run and average run time; a donut of how every
  test ended and one of why tests failed; the pass rate and the tests of each
  run; how long runs took; failures by flow. Filters for period, flow, person
  and outcome apply to every chart. The charts are SVG drawn by the page itself,
  with no chart library, and the page's CSP allows scripts from its own origin
  only.
- **Triage.** The tests that fail most, the flaky ones, and failures with the
  same error grouped into one line. Each failure gets a **kind**, named exactly
  as the framework's `FailureClassifier` names it (`api-server-error`,
  `ui-missing-locator`, `permissions-or-rbac`…), read from the error message by
  ordered rules, and a line on where to look.
- **Similar known problems (RAG, retrieval only).** For each failing test, the
  three notes most likely to explain it, chosen from the 60 seeded defects (built
  from `bank/practice.js` by `npm run knowledge:build`) and the failure kinds. The
  ranking is BM25, the classic search-engine formula, in plain JavaScript: no
  embeddings, no model, and nothing leaves the server. An eval in the runner's
  tests searches with every seeded-defect test title, minus the bug's name, and
  checks the right bug comes back: **51 of 55 first, 54 in the top three**.
- **Download.** An HTML report — a summary and donut, then one section per kind
  of failure with its tests, errors and similar known problems — that opens in
  any browser and prints to PDF. Or a CSV, one row per failed or flaky test,
  with cells guarded against spreadsheet formulas.

<p align="center">
  <img src="../assets/runner-triage.png" alt="The Triage tab: a failing test opened to its error, where to look, and three similar known problems with their scores" width="900" />
</p>

```bash
npm run flows:list                        # every flow, with its id
npm run test:flow -- --flow group-sanity  # run one locally
npm run test:remote -- --flow group-sanity
npm run test:runner                       # the runner's own tests, stubbed
npm run test:runner:smoke                 # one type: smoke, sanity or functional
npm run test:runner:headed                # the same, in a Chrome window
npm run knowledge:build                   # refresh the Triage notes from bank/practice.js
```

`Sanity Test` is the display name, `sanity` the short name, and `group-sanity` the identifier
used by the CLI and the workflow. Identifiers are stable; names may change.

Full setup — token scope, accounts, deployment: **[`docs/remote-test-runner.md`](../remote-test-runner.md)**
and **[`test-runner/README.md`](../../test-runner/README.md)**.
