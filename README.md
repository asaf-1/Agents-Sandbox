<p align="center">
  <img src="docs/assets/agents-sandbox-logo.png" alt="Agents-Sandbox: infrastructure and architecture for AI agents" width="640" />
</p>

<p align="center">
  <a href="https://github.com/asaf-1/Agents-Sandbox/releases/latest"><img src="https://img.shields.io/github/v/release/asaf-1/Agents-Sandbox?label=version&color=8957e5" alt="Latest version" /></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/changelog-dated-8957e5" alt="Changelog" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-all%20rights%20reserved-lightgrey" alt="All rights reserved" /></a>
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Playwright-1.66-2EAD33?logo=playwright&logoColor=white" alt="Playwright 1.66" />
  <img src="https://img.shields.io/badge/OpenAPI-3.1-6BA539?logo=openapiinitiative&logoColor=white" alt="OpenAPI 3.1" />
  <img src="https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white" alt="Vitest 5" />
  <img src="https://img.shields.io/badge/tests-847%20passing-brightgreen" alt="847 tests passing" />
  <img src="https://img.shields.io/badge/Python-pytest%20%2B%20Playwright-3776AB?logo=python&logoColor=white" alt="Python: pytest and Playwright" />
  <img src="https://img.shields.io/badge/Appium-Android%20app-662D91?logo=appium&logoColor=white" alt="Appium: the Android app" />
  <img src="https://img.shields.io/badge/CI-4x4%20sharded-1f6feb" alt="CI 4x4 sharded" />
</p>

<p align="center">
  <b>A real web app that breaks on purpose, and the AI agents that fix the tests.</b>
</p>

---

Agents-Sandbox is a testbed for AI-native QA. It ships a real Node server with
a React frontend, an OpenAPI-documented JSON API, and defects that can be armed
deterministically — then points six Playwright agents at it to plan, generate,
diagnose, heal, and report. No mocked UI, no fake failures.

Its React frontend is **Sandbox Bank**: a practice bank with a crypto
exchange, real accounts in Postgres, and planted bugs.
**[Try it live](https://agents-playground-app.onrender.com/app)**.

It also ships a **remote test runner**: a separate web app your colleagues sign
into to run the suite on the pipeline, without any GitHub, repository, or
pipeline access of their own.

## See it

<p align="center">
  <img src="docs/assets/see-it.gif" alt="Sandbox Bank, practice mode, cards, API keys, the test runner and its reports and triage, a k6 load test, the website's tests inside a Kubernetes cluster watched in k9s, and tracing in Jaeger, one picture after another" width="900" />
</p>
<p align="center">
  <sub>Sandbox Bank, practice mode, cards, API keys, the test runner and its reports and triage, a k6 load test, the website's tests running inside a Kubernetes cluster as k9s shows them, and tracing in Jaeger, one after another. The runner's runs are pretend (recorded with its stub mode); the load test and the cluster run are real runs on a PC; every screen is real.</sub>
</p>

## Quick start

```bash
npm install
npx playwright install chromium
npm run build        # builds the React surface at /app
npm start
```

| URL                              | What                          |
| -------------------------------- | ----------------------------- |
| `http://127.0.0.1:4173/`         | Sandbox Bank (the front door) |
| `http://127.0.0.1:4173/app`      | React SPA: Sandbox Bank       |
| `http://127.0.0.1:4173/api/docs` | Swagger UI (OpenAPI 3.1)      |

## Commands

| Command                                                                    | What it does                                                    |
| -------------------------------------------------------------------------- | --------------------------------------------------------------- |
| `npm start`                                                                | Serve the app on `127.0.0.1:4173`                               |
| `npm run dev:all`                                                          | Serve the app with its Insights service beside it               |
| `npm run build`                                                            | Build the React surface to `public/app`                         |
| `npm run dev:web`                                                          | Vite dev server for the React surface                           |
| `npm test`                                                                 | Full Playwright suite — 847 tests                               |
| `npm run test:ui-only` (or `test:ui-only:headed`)                          | The 43 UI-only tests, hidden or in a visible Chrome             |
| `npm run py:setup`, then `npm run test:py` (or `test:py:headed`)           | The Python suite: pytest and Playwright for Python              |
| `npm run test:mobile` (or `test:mobile:headed`)                            | The phone app's Appium tests, on an Android emulator            |
| `npm run test:mobile:py` (or `test:mobile:py:headed`)                      | The phone app's tests in Python (Appium's Python client)        |
| `npm run test:mobile:runner` (or `test:mobile:runner:headed`)              | The Test Runner app's Appium tests, on the same emulator        |
| `npm run mobile:live`, `npm run mobile:runner:live`                        | A second build of each app that talks to the live site          |
| `npm run mobile:runner:phone`                                              | The Test Runner app for your own Android phone, on your Desktop |
| `npm run test:unit`                                                        | Vitest + Testing Library + MSW                                  |
| `npm run test:sanity`                                                      | Fastest confidence check, one spec                              |
| `npm run test:canary`                                                      | The bank canary, the short check run after a merge              |
| `npm run k6:stress` (or `baseline`, `load`, `spike`, `soak`, `breakpoint`) | A k6 load test on a fresh bank on your PC                       |
| `npm run k8s:k9s`                                                          | k9s: watch the local Kubernetes cluster live                    |
| `npm run k8s:argocd`                                                       | ArgoCD's address, and its first password in your clipboard      |
| `npm run k8s:version`                                                      | The bank's version Git names, and the ones you can go back to   |
| `npm run k8s:test:jobs`                                                    | The website's tests inside the cluster, as seven Jobs           |
| `npm run test:contract`                                                    | The bank's core API replies and their fields                    |
| `npm run test:visual`                                                      | Screenshot comparison (opt-in)                                  |
| `npm run test:e2e:ui`                                                      | Playwright UI mode, for debugging a failure                     |
| `npm run format:check`                                                     | Prettier — one of the two checks CI runs                        |
| `npm run flows:list`                                                       | Every flow the remote runner can start, with its id             |
| `npm run flows:check`                                                      | Fail if the flow catalog is stale — the other CI check          |
| `npm run test:flow -- --flow group-sanity`                                 | Run one catalog flow locally                                    |
| `npm run test:remote -- --flow group-sanity`                               | Start it on the GitHub-hosted runner                            |
| `npm run test:runner`                                                      | The test runner's own browser tests, against its stub           |
| `npm run test:runner:headed`                                               | The same, in a Chrome window you can watch                      |
| `npm run trace:up`                                                         | Start Jaeger, the trace viewer, on your PC (Docker)             |
| `npm run trace:start`                                                      | Serve the app with tracing on, sending to Jaeger                |
| `npm run trace:down`                                                       | Stop Jaeger and wipe its traces                                 |
| `npm run test:tracing`                                                     | Tracing's own tests, with no Docker needed                      |
| `npm run test:traced -- <spec>`                                            | Run tests with tracing on; each links to its trace              |
| `npm run bug-hunt`                                                         | Walk every page as five users and report what breaks            |
| `npm run bug-hunt:score -- <folder>`                                       | Score a `/bug-hunt` run with Claude against the bugs            |
| `npm run media:record`                                                     | Record the README's GIFs and the slide PNGs again               |
| `npm run test:docker:e2e`                                                  | Full regression inside the container                            |

Agent scenarios, per-category runs, and the rest are in
[`docs/repo-guide.md`](docs/repo-guide.md#test-commands).

## What's in it

|                                |                                                                                                                                                                                                                                                                                                                                      |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **One server**                 | Sandbox Bank's React pages at `/app` and every API, served by one zero-framework Node server; `/` opens the bank.                                                                                                                                                                                                                    |
| **Sandbox Bank**               | A practice bank with a crypto exchange: real accounts in Postgres, cards, loans, trading, a shop with a real checkout and back office, an audit log, a GraphQL API, a layout made for phones, and 59 faults planted on purpose, one at a time by level, with progress kept on your account.                                          |
| **Phone app**                  | Sandbox Bank as an Android app (React Native with Expo): every customer page of the website on a phone, the same bank and planted bugs, tested with Appium and WebdriverIO on an emulator. On your PC, never on the PR gate.                                                                                                         |
| **Test Runner app**            | The test runner as a second Android app: pick a suite, watch it run on GitHub, read what failed and why, on a phone. One account works on the website and in the app, and a build for your own phone talks to the live runner.                                                                                                       |
| **Insights microservice**      | Where a customer's money went this month, worked out by a second service the bank calls: its own Node program, image, pod and Render service, with a shared secret and network rules. If it is slow or down, the bank still works and Insights says so.                                                                              |
| **Database**                   | Postgres: Neon on Render, PGlite in memory everywhere else, built from numbered migrations.                                                                                                                                                                                                                                          |
| **Tracing**                    | Each Sandbox Bank request and every database query inside it, with the test's own steps, as one timeline in Jaeger on your PC. Free OpenTelemetry parts, and off unless you switch it on.                                                                                                                                            |
| **Bug hunt**                   | Five walkers with no AI, or Claude exploring like a tester (`/bug-hunt`), report what they find with honesty labels, then score themselves against the planted bugs. On demand only.                                                                                                                                                 |
| **Load tests**                 | k6 plays many people at once on a fresh bank, in six stages from light use to a spike, a ten-minute soak and a breakpoint, then checks the money still adds up. On your PC, or from the test runner on a GitHub machine; never Render.                                                                                               |
| **JSON API + contract**        | The bank's API and health checks, and its back office's orders, products, users, sign-in and RBAC-gated changes. OpenAPI 3.1 spec with `ajv` tests validating live responses against it.                                                                                                                                             |
| **Defects you arm on purpose** | Per-`runKey` flags spanning DOM/selector, async/state, i18n, accessibility, auth/session and API-contract categories. Off by default.                                                                                                                                                                                                |
| **Six QA agents**              | planner, generator, healer, senior-leader, diagnostician, reporter — driven through the `playwright-test` MCP server. They fix the **tests**, never the app.                                                                                                                                                                         |
| **UI-only and Python tests**   | 43 tests that do everything a person does, through the page, on every screen and from both sides of every flow; and a Python suite (pytest and Playwright for Python) where one test can use the page, the API or both, with API tests that drive the bank through a Python SDK. Both in the test runner next to API and End-to-End. |
| **A result block per test**    | After every test, one `[RESULT]` block in the log: what the test expected, each API call with its status, the IDs and amounts it used, and the page it ended on. Secrets are never printed.                                                                                                                                          |
| **Tests that share nothing**   | Every test makes what it changes: its own customer, its own shop product, its own switch for planted faults, so tests run side by side, in any order and again and again, and never trip over each other. A check reads every test file of every kind and fails if one starts sharing.                                               |
| **Tests that never guess**     | No test waits by the clock, for network quiet, or by forcing a click past Playwright's checks: each waits for the real thing (an element, an answer, a server's ready line, the page's own frames or clock). A check reads every test, script and workflow and fails if one comes back.                                              |
| **Remote test runner**         | A separate app: colleagues sign in, pick what to run in plain words (two dropdowns narrow it to a type, a part of the bank or one heading), watch it run on GitHub Actions, and read reports and a triage of what failed. People with an invite code sign up; accounts are kept in Neon.                                             |
| **Kubernetes and Terraform**   | The app in a real kind cluster that Terraform builds and ArgoCD keeps equal to Git (GitOps), its website tests running inside it as Jobs (watched live in k9s), a canary after every merge, and the repository's own settings as code.                                                                                               |
| **CI**                         | Branch-first PR flow, pre-push hook, AI review gate, post-merge canary, scheduled regression, and version updates that merge themselves: Dependabot's Terraform providers and a weekly tools bot, each after its gates and, when needed, a real cluster.                                                                             |
| **Security scan**              | OWASP ZAP scans the website (`/` and `/app`) on PRs that change it: passive and report only, never the test runner. `security-scan.yml`.                                                                                                                                                                                             |

## Sandbox Bank

A practice site for testers, like ParaBank with a crypto exchange's look: fake
money, real accounts, and 59 bugs planted on purpose. The Practice guide says
how to hunt them; Your progress lists them as a checklist, one line each, by
level, to turn on one at a time and tick as you find them, and an account you
sign up for keeps the ticks. Your date, in the top bar, moves your own
calendar a day at a time so scheduled payments come due. Try it
[live](https://agents-playground-app.onrender.com/app), or open `/app` after
`npm start`.

For more info, see the [Sandbox Bank documentation](docs/features/sandbox-bank.md)
and the [database documentation](docs/database.md).

## Phone app

The same bank as an Android app: five tabs (Home, Pay, Cards, Practice, More)
with every customer page of the website, built with React Native and Expo. Its
tests use Appium and WebdriverIO on an emulator: each run starts a bank of its
own, each test makes its own customer, opens the app with its own run key, and
taps, types and reads the screen like a person: 37 tests, from a transfer and
the keyboard on every typing screen to the back button, rotation, no network, links to a screen,
Android's permission question and an app too old for the bank, plus 3 in
Python. The app sends its version on every call, and one older than the bank
serves shows "Update required" instead of breaking. `npm run mobile:live`
builds a second app that talks to the live bank. They run on your PC with
`npm run test:mobile` and `npm run test:mobile:py`, or on GitHub from the test
runner's Mobile heading (an emulator on GitHub's machine, about 20 minutes),
never on the pull-request gate; the gate only reads a few files, in seconds.

For more info, see the [phone app documentation](docs/features/mobile-app.md).

## Insights microservice

The bank's Insights page shows where a customer's money went this month, next
to last month. The numbers come from a second service: a small Node program
with no packages, its own image and Kubernetes pod, and a third free service on
Render. The bank checks who is asking and sends only their history; the service
counts it, behind a shared secret, and in the cluster only the bank's pods can
reach it. If it is slow or down, the bank waits 2 seconds, says Insights isn't
available, and everything else keeps working. Run both with `npm run dev:all`.

For more info, see the [Insights documentation](docs/features/insights.md).

## Kubernetes, Terraform and the canary

The app also runs in a real Kubernetes cluster that Terraform builds on your
machine, and a canary deploys every merge to one on GitHub. Its website tests
can run inside the same cluster as Kubernetes Jobs, one per part of the site,
watched live in k9s.

On your machine the cluster works the GitOps way: ArgoCD runs inside it, reads
`main` and deploys the app from there by itself. One line in Git names the exact
version that runs, so going back is undoing one line. The one secret the app needs
is in Git too, sealed, and only the cluster can open it. Change the cluster by hand
and its screen shows exactly what differs from Git.

A version checker keeps Playwright, Node, Terraform, kind and the scanners
current and in line with each other, reading each from its own official source.

For more info, see the [Kubernetes, Terraform and canary documentation](docs/features/kubernetes.md).

## AI agents

```
senior leader → pod plan → planner / generator or diagnostician → healer | reporter
```

Drift — a renamed control, slow or flaky data, a 4xx/5xx, a 401/403 — gets
**healed**. By-design defects get **reported**. The distinction is the point.
Their demos run on Sandbox Bank's own pages: the planted Refresh-to-Reload
rename, a broken product page, an orders outage, and a price that breaks its
API schema.

Definitions live in `.claude/agents/`.
Details in [`docs/repo-guide.md`](docs/repo-guide.md#ai-agents).

## Remote test runner

Someone needs to run your tests, and giving them repository access is the wrong
answer. They sign in to a separate app instead, pick a suite in plain words, and
watch it run on GitHub Actions. Reports chart two weeks of runs, and Triage
ranks what fails, with similar known problems found by a keyword search (RAG,
retrieval only). It runs [live](https://agents-playground-test-runner.onrender.com)
on Render; people sign up with an invite code from the repository's owner, and
their accounts are kept in Neon, so a restart forgets nobody.

For more info, see the [test runner documentation](docs/features/test-runner.md)
and the [test runner setup guide](docs/remote-test-runner.md).

## Test Runner app

The test runner as an Android app, next to the bank's: six tabs (Dashboard, Run,
History, Reports, Triage, Settings) with everything the runner's web page has. It
calls the same API, so one account works in both. A run's screen moves from
Queued to Passed or Failed by itself, and names the tests that failed. Its 38
Appium tests each start a runner of their own in stub mode, so no real run ever
starts: signing in and up, starting and cancelling runs, console output, Users,
rotation, no connection, the keyboard, and a runner that is still waking up.
`npm run mobile:runner:phone` builds it for your own phone, talking to the live
runner.

For more info, see the [Test Runner app documentation](docs/features/test-runner-app.md).

## Load tests

k6 plays many people using the bank at once, on a fresh bank it starts itself:
reading, moving money, buying, logging in, a sudden spike, ten minutes of
steady use, and a rising load until the bank breaks. Each run ends with one
`[RESULT]` block: how fast, how many errors, and whether the money still adds
up. Run it on your PC, or from the test runner's Performance suites on a
GitHub machine. It runs only against `127.0.0.1`, never Render.

For more info, see the [load test documentation](docs/features/load-tests.md).

## Tracing

A test that gets a 200 it shouldn't sees only the answer. A trace shows what
the bank did to give it: the request, and every database query underneath with
its own time and its SQL. Run a test with `npm run test:traced` and its
`[RESULT]` block links to its trace, with the test's own steps on the same
timeline. One planted bug shows up as a query with no owner check. It runs on
your PC only, with free OpenTelemetry parts and Jaeger, and it is off unless
you switch it on.

For more info, see the [tracing documentation](docs/features/tracing.md).

## Bug hunt

A hunt for bugs nobody wrote a test for. Five walkers go through the whole bank
side by side, press the buttons on their own account, and report every crash,
server error, console error or dead link, each with honesty labels and a
fingerprint. Only at the end do they score themselves against the 59 planted
bugs. No AI, on your PC, only when you run `npm run bug-hunt`.

Or let Claude hunt: the `/bug-hunt` skill explores the bank like a tester,
blind and capped, and finds the quiet bugs a walk can't see (a wrong amount,
someone else's data). Its first run found 17 of the planted bugs and two real
ones, since fixed.

For more info, see the [bug hunt documentation](docs/features/bug-hunt.md).

## UI-only and Python tests

Most browser tests set up their data through the API to be fast. The UI-only
tests never touch it: they sign up through the form, move money, ask for it,
answer a ticket as staff in a second browser, and read every result off the
screen, the way a customer would. A guard fails any of them that reaches the
API. Next to them, a small Python suite runs the same bank with pytest and
Playwright for Python, through the page, the API, or both in one test, with
every package pinned to its hash. Its API tests drive the bank through a
Python SDK written by hand.

For more info, see the [UI-only and Python tests documentation](docs/features/ui-only-and-python-tests.md).

## Documentation

| Document                                                                                 | For                                                                 |
| ---------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| [`docs/repo-guide.md`](docs/repo-guide.md)                                               | Full repo reference: every surface, path, test command, and CI rule |
| [`docs/features/sandbox-bank.md`](docs/features/sandbox-bank.md)                         | Sandbox Bank: everything it does, with pictures                     |
| [`docs/features/mobile-app.md`](docs/features/mobile-app.md)                             | The phone app: Sandbox Bank on Android, and its Appium tests        |
| [`docs/features/insights.md`](docs/features/insights.md)                                 | Insights: the bank's first microservice, and the Python SDK         |
| [`docs/features/test-runner.md`](docs/features/test-runner.md)                           | The test runner: what a colleague sees, with pictures               |
| [`docs/features/test-runner-app.md`](docs/features/test-runner-app.md)                   | The Test Runner app: the runner on a phone, and its Appium tests    |
| [`docs/features/kubernetes.md`](docs/features/kubernetes.md)                             | The cluster, the canary, the infra bots, GitHub as code             |
| [`docs/features/tracing.md`](docs/features/tracing.md)                                   | Tracing: one timeline from a request to its queries, in Jaeger      |
| [`docs/features/bug-hunt.md`](docs/features/bug-hunt.md)                                 | The bug hunt: five walkers or Claude, honesty labels, a score       |
| [`docs/features/load-tests.md`](docs/features/load-tests.md)                             | Load tests with k6: the six stages, the limits, the money check     |
| [`docs/features/ui-only-and-python-tests.md`](docs/features/ui-only-and-python-tests.md) | UI-only tests, and the Python suite with pytest                     |
| [`docs/test-cases.md`](docs/test-cases.md)                                               | Every test and its expected result, and the 59 planted bugs         |
| [`docs/database.md`](docs/database.md)                                                   | Every table the bank keeps, drawn                                   |
| [`docs/remote-test-runner.md`](docs/remote-test-runner.md)                               | The runner: pipeline, flows, deployment                             |
| [`docs/ai-infrastructure-runbook.md`](docs/ai-infrastructure-runbook.md)                 | Cold-start inventory for agents and operators                       |
| [`docs/pre-merge-review-and-canary.md`](docs/pre-merge-review-and-canary.md)             | Pre-push, AI review, merge, post-merge canary                       |
| [`docs/react-surface-defects.md`](docs/react-surface-defects.md)                         | Every armable defect and what it breaks                             |
| [`docs/flow-naming.md`](docs/flow-naming.md)                                             | How the test flows get their names                                  |
| [`CHANGELOG.md`](CHANGELOG.md)                                                           | What changed, and what's still missing                              |

## Contributing

Work reaches `main` through a pull request from a feature branch. The pre-push
hook runs formatting and the full Playwright suite; `PR Validation / Pre-Merge
Gate` and `AI Review Gate / Current Head Review` must both pass for the exact
head SHA. Details in
[`docs/pre-merge-review-and-canary.md`](docs/pre-merge-review-and-canary.md).

## Changelog

Every release carries its notes:
**[github.com/asaf-1/Agents-Sandbox/releases](https://github.com/asaf-1/Agents-Sandbox/releases)**

The full history, including what is still missing, is in
[`CHANGELOG.md`](CHANGELOG.md).

## License

All rights reserved. The code is public to read; it may not be copied or
reused without permission. See [LICENSE](LICENSE).
