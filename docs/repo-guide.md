# Repository guide

Technical reference for the repository: components, test commands, paths and CI rules.

See also: [`docs/remote-test-runner.md`](remote-test-runner.md) for the runner,
[`docs/ai-infrastructure-runbook.md`](ai-infrastructure-runbook.md) for the
cold-start inventory, and [`docs/flow-naming.md`](flow-naming.md) for how test
flows are named.

---

## AI Agents

This repo is wired for the official Playwright agents plus three custom siblings, addressable from a Claude Code / VS Code / OpenCode harness through the `playwright-test` MCP server (`.mcp.json`):

- **senior leader** (custom) — flattens work into AI-native pods, writes specialist handoff briefs, and sets validation/closeout gates
- **planner** — explores the app and writes a test plan to `specs/`
- **generator** — turns a plan item into a real spec under `tests/e2e/generated/`
- **healer** — runs tests, root-causes failures, and rewrites the broken test
- **diagnostician** (custom) — read-only RCA: evidence + classification → heal-vs-report verdict
- **reporter** (custom) — persists a local bug record + Obsidian incident/healing note

Pipeline: `senior leader → pod plan → planner/generator or diagnostician → (healer | reporter)`. Drift (a renamed control, slow/flaky data, a 4xx/5xx, a 401/403) is healed; by-design defects are reported. The agents fix the **tests**, never the app. Claude agent definitions live in `.claude/agents/`. For a complete, workspace-agnostic walkthrough (installation, terminology, seed, `storageState`, flag store, RBAC, and the full agent definitions) see **`md/PORTABLE_AGENT_ADOPTION_GUIDE.md`**; this repo's specifics are in `md/PLAYWRIGHT_AGENTS_ADOPTION_PLAN.md` and `md/PLAYGROUND_EXPANSION_DESIGN.md`.

## What Is In The Repo

- A zero-framework Node server (`server.js`) that serves Sandbox Bank and every API; `/` redirects to `/app`. The original demo site's pages (`/login`, `/dashboard`, `/user-manager` and the rest) were removed on 2026-11-20 and answer 404; everything they showed now lives in the bank
- A Vite + React + TypeScript SPA at `/app` (Sandbox Bank, with the back office's Orders, Users, Products + detail, and Sign-in status) using React Router, TanStack Query, React Hook Form + Zod, and Radix UI — built to `public/app` and served by the same Node server with a client-side routing fallback
- An OpenAPI 3.1 spec (`bank/openapi.json`) served at `/api/openapi.json` with Swagger UI at `/api/docs`
- The bank's API under `/api/bank` with its own health checks (`/api/bank/health/live` and `/ready`), plus the back office's routes for orders loading (stable, slow, flaky), products, users with RBAC-gated changes (Delete is Admin-only), the back-office sign-in (`/api/login`, `/api/logout`, `/api/session`), and a per-runKey drift flag store (`/api/test/flags`), and a test-only `POST /api/bank/test/products` that makes a product of one test's own (off on the live site, where `NODE_ENV=production`)
- A Playwright suite of `981` tests (979 run + 2 opt-in skips), 57 of them UI-only (`@ui-only`: everything through the page, never the API), covering a smoke and a sanity test for every screen, functional positive/negative, non-functional quality, API contracts, OpenAPI schema contracts, self-healing, diagnosis, orchestration, policy/planning, QA/staging repair flows, authentication/session and RBAC scenarios, the React `/app` surface and its injected defects, OpenAI narrative-enrichment fallback paths, and a real-agent proof with an opt-in live OpenAI smoke — plus `18` Vitest component/unit tests (Testing Library + MSW), k6 load tests in six stages (`tests/k6/`), and a Python suite of `15` tests (pytest and Playwright for Python, `tests/python/`, its API tests through the bank's own Python SDK in `framework/python/bank_sdk/`; see `docs/features/ui-only-and-python-tests.md`)
- The Insights service (`services/insights/`): the bank's first microservice, a Node program with no packages that works out a customer's spending statistics for `/app/insights`. The bank calls it with a shared secret and waits 2 seconds at most (`bank/insights.js`); it runs beside the bank on the PC (`npm run dev:all`), in Docker (profile `services`), in the kind cluster (`k8s/25-`, `35-`, `45-insights-*.yaml`) and in-process on Render, where a free service would sleep (`INSIGHTS_BUILT_IN` in `render.yaml`); see `docs/features/insights.md`
- The phone app (`mobile/`, since 2026-12-13): Sandbox Bank as an Android app, built with React Native and Expo, with its own `package.json` so the root install, the gate and the images never carry it. Five tabs hold 29 of the website's 43 pages (`mobile/src/webPages.ts` lists them all); its 80 Appium tests (WebdriverIO, UiAutomator2) live in `tests/mobile/`, one folder per test type, with their page objects in `framework/mobile/pom/` and their helpers in `framework/mobile/`, plus 3 in Python (`tests/mobile/test_phone.py`, Appium's Python client, helpers in `framework/python/mobile_fixtures.py`), and run on the PC on an Android emulator with `npm run test:mobile` and `npm run test:mobile:py`, each run on a bank of its own; the PR gate only reads files for it (`tests/e2e/infra/mobile-app.spec.ts`, `screen-tests.spec.ts`); the app sends its version (`X-App-Version`, from `mobile/app.json`) on every call and the bank refuses one older than its `oldestAppVersion` (`bank/appVersion.js`, on `/api/bank/status`) with 426, so the app shows "Update required"; `npm run mobile:live` builds a second app, "Sandbox Bank Live", which talks to the live bank (its address is in `mobile/src/address.live.ts` only, and no test ever uses it); see `docs/features/mobile-app.md`
- Both phone apps (since 2026-12-21): on every screen with text boxes, the box in use and its form's button stay above the keyboard (`src/components/keyboard.tsx`, the same file in both apps); on the bank's Loans and Edit profile, taller than the screen, the button sits in a bar right above the keyboard. `tests/mobile/non-functional/keyboard.spec.ts` and `tests/mobile-runner/non-functional/keyboard.spec.ts` tap every box of every form; a quick check in `tests/e2e/infra/mobile-app.spec.ts` keeps it in place. The Test Runner app says "Waking up the test runner" while the live runner's first answer is slow (`tests/mobile-runner/non-functional/waking-up.spec.ts`).
- The test runner's phone app (`mobile-runner/`, since 2026-12-20): the test runner as a second Android app, "Test Runner", built with the same tools as the bank app and with its own `package.json`. Six tabs: Dashboard, Run (suites, pages and single checks; each category is one line that opens in place), History, Reports, Triage and Settings (the account, Users for an administrator, the theme, where runs go). A run is watched from queued to its result, with its console output on a screen of its own. It calls the same `/api/*` as the runner's page and signs in with the same cookie, at `http://127.0.0.1:4300` only, which `adb reverse` points at a runner on the PC. `npm run mobile:runner:build` builds it. The app sends its version (`X-App-Version`, from `mobile-runner/app.json`) on every call, and the runner refuses one older than it serves (`test-runner/src/app-version.js`) with 426, so the app shows "Update required". A live version, "Test Runner Live" (`npm run mobile:runner:live`, `mobile-runner/src/address.live.ts`), talks to the live runner; no test ever uses it. Its 57 Appium tests (`tests/mobile-runner/`, one folder per test type) run on the PC with `npm run test:mobile:runner`: each test starts a test runner of its own in stub mode (a pretend GitHub in memory) and signs up its own users, so nothing reaches GitHub or Render. The PR gate only reads files for it, in `tests/e2e/infra/mobile-app.spec.ts` (every entry in the runner page's menu has a screen in the app, every address the app calls is answered by `test-runner/server.js`, the app stays out of the images and calls only the runner on the PC), `screen-tests.spec.ts` and `result-block.spec.ts`.
- Agent modules under `framework/agents/` grouped by `recovery/`, `diagnosis/`, `validation/`, `repair/`, `reporting/`, `llm/`, and `obsidian/`, with explicit scenario artifact output under `.artifacts/scenarios/`, patch-plan output under `.artifacts/patches/`, and local bug-report evidence under `.artifacts/bug-reports/`
- Page-level self-healing through shared page objects, page profiles, page contracts, and fixture-backed UI actions under `framework/pom/`, `framework/agents/recovery/pageProfiles/`, `framework/agents/validation/contracts.ts`, and `framework/fixtures/baseTest.ts`
- Multi-agent orchestration layer under `framework/orchestrator/` (`IncidentRouter`, `AgentRegistry`, `PolicyEngine`, `ExecutionPlanner`) with a local `framework/memory/IncidentMemoryStore`
- Repair flow (`PatchPlanner`, `PatchApplier`, `RepairVerifier`) gated to QA/staging only — production is hard-skipped
- Obsidian vault notes for scoped task tracking, test mapping, daily regression reports, and handoffs between agents
- Obsidian closeout guard that inspects changed files, checks required README/memory/task/test-map documentation, and writes workspace-state evidence
- GitHub Actions workflows for PR validation, main-branch regression, post-merge canary validation, and scheduled daily regression artifacts

## Runtime Surface

The AI agents' demos and the sanity, functional, non-functional and contract tests run on Sandbox Bank's own pages (moved there from the original demo site on 2026-11-20):

- Home (`/app`): the hero, the four area cards, and the links into the back office; the generic healer's link heal
- Orders (`/app/orders`): stable, slow (7 s) and flaky modes, Refresh, the loading line, and an error with Retry; the planted HEAL fault `ordersRefreshLabel` renames Refresh to Reload for the UI-change healing demo, and an outage longer than the page's own retry drives the network-recovery agent
- Users (`/app/users`): search, the New user dialog, and a ⋯ menu per row (View, Edit, and Delete for an Admin), for advanced locator healing (row menu, menu item, dialog select, dialog field and buttons)
- Product (`/app/products/:id`): the page checker's contract; the AI agents' test flag `productRenderBroken` sends a `"NaN"` price drawn over the buy area, for render validation and the bug reporter
- Sign-in status (`/app/account`): the back-office sign-in (Alice Admin, Bob Editor, Carol inactive, password `demo1234`), Sign out, and the expired-session state; `storageState` is real via a `setup` Playwright project
- RBAC: Admin/Editor/Viewer gating on user create/edit, Delete for an Admin only, and the planted over-permission defect `rbacBug` for the reporter; the bank's own audit log is for its Admin only; all drift is armed deterministically per-runKey through the flag store
- Optional OpenAI narrative enrichment through `OPENAI_API_KEY`; pass/fail logic stays deterministic without it
- Optional real OpenAI self-healing smoke through `RUN_LIVE_OPENAI_AGENT_TEST=true` plus `OPENAI_API_KEY`; normal regression skips it, and passing live runs write Obsidian evidence under `Reports/Healing/` and `Reports/Workspace/`
- UI-facing tests use a page-level self-healing pattern so one page-level improvement benefits multiple tests

## Tech stack

- **App server:** Node.js (zero-framework `http` server in `server.js`) serving the JSON APIs + the built SPA.
- **React surface (`/app`):** Vite 8, React 19, TypeScript, React Router 7, TanStack Query 5 (server state), React Hook Form 7 + Zod 4 (forms/validation), Radix UI (dialog, dropdown).
- **API contract:** OpenAPI 3.1 (`bank/openapi.json`) served at `/api/openapi.json`, with Swagger UI at `/api/docs` (`swagger-ui-dist`).
- **E2E tests:** Playwright 1.66 (Chromium); `@axe-core/playwright` (accessibility); `ajv` + `ajv-formats` (OpenAPI schema contract validation).
- **Component/unit tests:** Vitest 5 + Testing Library (React) + jsdom; MSW 3 (network mocking).
- **Phone app (`mobile/`):** Expo SDK 58, React Native 0.88, React Navigation 7; tested with Appium 4 (UiAutomator2 driver), WebdriverIO 10 and Mocha, on an Android emulator (Android Studio, Java 17).
- **Test Runner app (`mobile-runner/`):** the same Expo, React Native and React Navigation, `react-native-svg` for its icons and charts, `expo-file-system` for the theme and run options it remembers.
- **Formatting:** Prettier 3.
- **CI/runtime:** GitHub Actions (PR validation, AI review gate, post-merge canary, main + daily regression, GHCR runner publish); Node 26 hosts, PR validation included; Docker runner image `Dockerfile.e2e` (Playwright 1.66.1) for containerized regression.

## Containerized with Docker

The repo now has a shared Playwright runner image for local Docker runs, Jenkins, and GitHub Actions. The app `Dockerfile` is still the lightweight packaging gate; browser-based validation uses `Dockerfile.e2e` and the GHCR runner image `ghcr.io/asaf-1/genai-agenticai-demo-playwright`.

1. Log in to GHCR before the first pull:

   ```powershell
   docker login ghcr.io
   ```

   Use your GitHub username and a token with package read access.

2. Expect the first pull to download roughly `500MB-1GB`. Later runs are much faster because Docker reuses cached layers.

3. Pull or build the runner image:

   ```powershell
   npm.cmd run docker:pull-runner
   ```

4. Run a Linux-parity smoke check:

   ```powershell
   npm.cmd run test:docker:smoke
   ```

5. Run the full containerized regression:

   ```powershell
   npm.cmd run test:docker:e2e
   ```

6. Open an interactive shell inside the runner:

   ```powershell
   npm.cmd run docker:shell
   ```

Notes:

- The Docker path bind-mounts this repo into `/workspace` and keeps Linux `node_modules` in a Docker-managed volume so the Windows workspace stays clean.
- `.artifacts/` and `test-results/` remain on the host workspace for easy inspection.
- `.dockerignore` affects Docker build context only; the bind-mounted repo remains the visible runtime workspace inside the container.
- The first local run may build from `Dockerfile.e2e` if the GHCR image is not available yet.

## Test Commands

Grouped by what you are trying to do. Every one of these is a script in
`package.json`; `npm run` with no arguments lists them all.

### Everyday

| Command                       | What it does                                                                                                                                                                                                                                                                                                    |
| ----------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm test`                    | Alias for the full Playwright suite                                                                                                                                                                                                                                                                             |
| `npm run test:e2e`            | Full Playwright regression                                                                                                                                                                                                                                                                                      |
| `npm run test:unit`           | Vitest component and unit tests                                                                                                                                                                                                                                                                                 |
| `npm run test:ui-only`        | The 57 UI-only tests (`@ui-only`); `test:ui-only:headed` shows Chrome, one test at a time                                                                                                                                                                                                                       |
| `npm run py:setup`            | Makes `.venv/` and installs the Python suite's pinned packages (exact versions and hashes)                                                                                                                                                                                                                      |
| `npm run test:py`             | The Python suite (pytest and Playwright for Python) on its own fresh bank; `test:py:headed` shows Chrome                                                                                                                                                                                                        |
| `npm run test:mobile`         | The phone app's Appium tests on an Android emulator (builds the app when it changed, starts the emulator when none runs); `test:mobile:headed` shows the emulator's window; `test:mobile:smoke`, `test:mobile:sanity` and `test:mobile:functional` run one type; `test:mobile:py` runs the 3 Python phone tests |
| `npm run test:mobile:runner`  | The Test Runner app's 57 Appium tests on the same emulator, about 22 minutes; `test:mobile:runner:headed` shows its window; `test:mobile:runner:smoke`, `:sanity` and `:functional` run one type; one file with `-- --spec tests/mobile-runner/<folder>/<file>.spec.ts`                                         |
| `npm run mobile:runner:build` | Builds the Test Runner app (`mobile-runner/`) into an APK for the emulator, only when its files changed                                                                                                                                                                                                         |
| `npm run mobile:live`         | Builds the second version of the bank's app, which talks to the live bank (`.artifacts/live/`); `mobile:runner:live` does it for the Test Runner app                                                                                                                                                            |
| `npm run mobile:runner:phone` | Builds the Test Runner app for a real Android phone (its chip and the emulator's), talking to the live runner, signed with a key kept in `mobile-runner/.phone-key/` (made on the first build, never in git), and copies it to the Desktop as `TestRunner.apk`                                                  |
| `npm run test:smoke`          | Smoke suite: every screen renders, with no error in the page, the console or the network                                                                                                                                                                                                                        |
| `npm run test:sanity`         | Sanity suite: the controls of every screen respond                                                                                                                                                                                                                                                              |
| `npm run test:canary`         | The bank canary, run after a merge                                                                                                                                                                                                                                                                              |
| `npm run k6:baseline`         | A k6 load test on a fresh bank on this PC (also `load`, `stress`, `spike`, `soak`, `breakpoint`; the test runner runs them on GitHub too; see `docs/features/load-tests.md`)                                                                                                                                    |
| `npm run format`              | Prettier, write                                                                                                                                                                                                                                                                                                 |
| `npm run format:check`        | Prettier, check only — what CI runs                                                                                                                                                                                                                                                                             |

### Build and serve

| Command           | What it does                                           |
| ----------------- | ------------------------------------------------------ |
| `npm run build`   | Build the React surface to `public/app`                |
| `npm start`       | Serve the app on `127.0.0.1:4173`                      |
| `npm run dev:all` | The app, with its Insights service on `127.0.0.1:4175` |
| `npm run dev:web` | Vite dev server for the React surface                  |

A local test run frees ports 4173 and 4175 (the Insights service) first: a node server left running there
(with old code or other settings) is stopped and a fresh one is started, so a
run never reuses it. CI, `--list`, the test workers and the cluster run are
left alone (`framework/helpers/freeLocalPort.ts`). Every run also writes
`.artifacts/results.json`: each test's status, retries, the error with its
line, its steps and its `[RESULT]` block. New tests give every check a
message and split into named steps, so a failure says what broke and why;
API status checks go through `framework/helpers/apiCheck.ts`, which adds
what the server answered.

`node scripts/clear-leftovers.js` stops the processes an AI session started
and left running (shells, servers, watchers), and nothing else: everything
below that session's `claude.exe` except Claude Code's own helpers, plus old
leftovers that carry Claude's temp folder. `--dry-run` lists them first.
`/docs` runs it before it writes anything; `tests/e2e/infra/clear-leftovers.spec.ts`
checks its rules on a made-up process list.

### By test category

| Command                            | Covers                                                                        |
| ---------------------------------- | ----------------------------------------------------------------------------- |
| `npm run test:functional:positive` | Healthy user journeys                                                         |
| `npm run test:functional:negative` | Error paths and bad input                                                     |
| `npm run test:nonfunctional`       | Accessibility, latency budgets, mobile layout, broken-page detector           |
| `npm run test:backend`             | The API suite: REST, GraphQL and the OpenAPI contract                         |
| `npm run test:contract`            | The bank's core API replies and their fields                                  |
| `npm run test:visual`              | Screenshot comparison (opt-in; a saved picture for Windows and one for Linux) |
| `npm run test:generated`           | Specs written by the generator agent                                          |

### One agent scenario at a time

| Command                        | Scenario                                        |
| ------------------------------ | ----------------------------------------------- |
| `npm run test:ui-heal`         | A renamed control, healed                       |
| `npm run test:flaky`           | Flaky network, recovered                        |
| `npm run test:api`             | An API answer that breaks its schema, diagnosed |
| `npm run test:dynamic`         | Dynamic content validated                       |
| `npm run test:generic-healing` | Generic self-healing path                       |
| `npm run test:page-contracts`  | Page contracts validated                        |
| `npm run test:classification`  | Failure sorted, patch proposed                  |
| `npm run test:real-agent`      | Live agent proof (needs `OPENAI_API_KEY`)       |

Each scenario writes a `report.json` and a screenshot to
`.artifacts/scenarios/<scenario>/`. A failed test, any test, also keeps a
recording of its second run and a screenshot in `.artifacts/test-results/`
(open one with `npx playwright show-trace <trace.zip>`).

### Remote test runner

| Command                                              | What it does                                          |
| ---------------------------------------------------- | ----------------------------------------------------- |
| `npm run flows:list`                                 | Every flow the pipeline can run, with its id          |
| `npm run flows:discover`                             | Regenerate `flow-catalog.json`                        |
| `npm run flows:check`                                | Fail if the committed catalog is stale — what CI runs |
| `npm run test:flow -- --flow group-sanity`           | Run one catalog flow locally                          |
| `npm run test:remote -- --flow group-sanity --watch` | Start it on the GitHub-hosted runner                  |

Note the argument is the flow **id** (`group-sanity`), not the display name
(`sanity`). Ids are stable; names are not. `flows:list` prints both.

### Debugging a failure

| Command                   | What it does                       |
| ------------------------- | ---------------------------------- |
| `npm run test:e2e:headed` | Run with a visible browser         |
| `npm run test:e2e:ui`     | Playwright's UI mode               |
| `npm run test:e2e:debug`  | Playwright inspector, step through |

### Docker

| Command                         | What it does                            |
| ------------------------------- | --------------------------------------- |
| `npm run docker:prepare-runner` | Pull the GHCR runner image, or build it |
| `npm run test:docker:smoke`     | Sanity spec inside the container        |
| `npm run test:docker:e2e`       | Full regression inside the container    |
| `npm run docker:shell`          | A shell in the runner container         |

### Housekeeping

| Command                                                            | What it does                                                            |
| ------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| `npm run obsidian:closeout -- --title <title> --summary <summary>` | Closeout guard: checks required docs changed, writes workspace evidence |
| `npm run review:claude:pull -- --pr <number>`                      | Pull a Claude PR review into the Obsidian inbox                         |
| `npm run review:ai:mark`                                           | Mark the AI review gate for the current head                            |

## Local Bug Reporting

- Run the local bug tracker against a scenario artifact:

  ```powershell
  node scripts/bug-reporting/run-local-bug-report.js --scenario flaky-network-recovery
  ```

- Scan the current scenario artifacts:

  ```powershell
  node scripts/bug-reporting/run-local-bug-report.js --scan-artifacts
  ```

- Confirm a manual page defect:

  ```powershell
  node scripts/bug-reporting/run-local-bug-report.js --manual-url /product/sku-123?state=broken --expect-text "Dynamic product output backed by the local validation API."
  ```

- Local bug records are written under `obsidian-vault/Reports/Bug Reports/` and evidence is written under `.artifacts/bug-reports/`.
- The tracker never opens external tickets in v1. It confirms the defect on the initial detection plus 3 reruns before creating or updating a local bug record.
- The storage boundary is additive and future-ready: a later Jira adapter can be added without rewriting the core confirmation or dedupe flow.

## Test Layout

The bank website's tests are organized by type (since 2027-01-01):

- `tests/backend/api/`: the API: REST, GraphQL and the OpenAPI contract, without a browser
- `tests/e2e/smoke/`: one test per screen: it renders, every part is in place, and nothing fails in the page, the console or the network; nothing is pressed
- `tests/e2e/sanity/`: one test per screen: its buttons, drop-downs, dialogs and links each respond; plus the bank canary
- `tests/e2e/functional/positive/`: user journeys and features that succeed
- `tests/e2e/functional/negative/`: refusals, invalid input, outages and the seeded defects
- `tests/e2e/non-functional/`: accessibility, latency and responsive layout
- `tests/e2e/infra/`: the repository's own checks, which read files only
- `tests/e2e/scenarios/`: the AI agents' scenarios
- `tests/e2e/generated/` (official-agent output; run with `npm run test:generated`)
- `tests/mobile/` (the phone app's Appium tests, WebdriverIO, in the same folders by type: `smoke`, `sanity`, `functional/positive`, `functional/negative`, `non-functional`; run with `npm run test:mobile`; and `test_phone.py` in Python, run with `npm run test:mobile:py`; not Playwright or the Python suite, so `npm test` and `npm run test:py` never load them)
- `tests/mobile-runner/` (the Test Runner app's Appium tests, in the same folders by type, run with `npm run test:mobile:runner`; same tools, same emulator)

### Test architecture

- **Page objects** (`framework/pom/<section>/<Screen>Page.ts`): one per screen, shared by every test that uses it. Parts that appear on many screens (menu, notification bell, account menu) are in `framework/pom/shell/`. Tests never look up an element themselves.
- **API client** (`framework/api/`): `new BankApi(request).cards.createCard(...)`, one class per area of the bank, with a method for each of the 113 operations in `bank/openapi.json`, named after its `operationId`. `TestHooksApi` and `SiteApi` hold the few addresses outside the specification. Tests never write an address by hand.
- **Helpers** (`framework/helpers/`): steps that several tests share, such as registering a customer or buying a coin.
- **The Android app** follows the same architecture: 34 page objects in `framework/mobile/pom/`, one smoke test per section and one sanity test per screen.
- **The remote test runner's website** follows it as well: 110 tests in `tests/runner/` (`api`, `smoke`, `sanity`, `functional/positive`, `functional/negative`, `non-functional`, `unit`), 8 page objects in `framework/runner/pom/`, an API client (`framework/runner/RunnerApi.ts`), and a server instance per test where a test changes state (`framework/runner/ownRunner.ts`).
- **The Android Test Runner app** too: 57 tests in `tests/mobile-runner/`, 12 page objects in `framework/mobile/runner/pom/`, one smoke test per group of screens and one sanity test per screen.
- **Static checks:** `tests/e2e/infra/screen-tests.spec.ts` (every screen has one page object, a smoke test and a sanity test, and no test looks up an element itself, for both websites and both Android apps) and `tests/e2e/infra/bank-api.spec.ts` (the API client matches the specification, and no test writes an address by hand).

## Obsidian Vault

This repo doubles as an **Obsidian vault** for shared agent memory, planning, and cross-session handoffs. It lives at the **repo root** in `obsidian-vault/` (moved up from `docs/obsidian-vault/`) — in Obsidian, **open the repo root as the vault** so every note is in scope, then exclude `node_modules` and `test-results` under Settings → Files & links.

- `AGENT_MEMORY.md` — canonical phase / status / next, the known-issues table, and the append-only stop-point history
- `00 Home.md` — vault index; plus `01 Project Map.md`, `02 Test Map.md`, `03 Agent and Obsidian Workflow.md`
- `06 Agents-Sandbox Guide.md` — the operator guide
- `Tasks/` — scoped task notes (latest: `008 Agents Playground Auth RBAC and Agent Roster.md`)
- `Reports/` — incident, healing, workspace, and local bug-report artifacts (gitignored except `README.md`)
- `Snapshots/` (cold-resume session state via the `/snapshot` skill), `Templates/`, and `Inbox/Agents/` (agent-to-agent handoffs)

The six Playwright agents write here: the **senior leader** coordinates pod handoffs and closeout gates, the **reporter** persists local bug records to `Reports/Bug Reports/` and incident/healing notes to `Reports/Incidents/` and `Reports/Healing/`. The **closeout guard** inspects changed files, checks that the matching docs were updated, and writes workspace-state evidence:

```powershell
npm run obsidian:closeout -- --title <title> --summary <summary>
```

## Workflow For Codex And Obsidian

- Keep repo-wide rules in `AGENTS.md`
- Keep shared project knowledge in `obsidian-vault/`
- Keep scoped implementation notes in `obsidian-vault/Tasks/`
- Use `.claude/agents/playwright-test-senior-leader.md` for pod orchestration
- The current source-of-truth task note is `obsidian-vault/Tasks/010 CSS Polish.md` for the CSS-only visual polish slice; the GitHub automation note remains `obsidian-vault/Tasks/009 GitHub Pre-Merge Review and Canary.md`, and the latest product expansion note remains `obsidian-vault/Tasks/008 Agents Playground Auth RBAC and Agent Roster.md`
- The main operator guide is `obsidian-vault/06 Agents-Sandbox Guide.md`
- The local/private bug-reporting reference note is `md/BUG_REPORTING_GUIDE.md` for bug lifecycle, severity, escalation, and future bug-reporting-agent workflow ideas
- The reusable md-folder handoff for expanding page-level self-healing is `md/PAGE_LEVEL_SELF_HEALING_PATTERN.md`
- Use the prompt pattern:

  `Read obsidian-vault/Tasks/<task-file>.md, implement it, run the listed validation, and update the note with the result.`

- Use `obsidian-vault/04 Daily Regression Automation.md` for unattended suite execution
- Treat top-level `md/` helper files as local/private notes, not shared project truth

## Merge And CI Rules

- End-to-end runbook for the pre-push hook → exact-head AI review → user-approved merge → post-merge canary: `docs/pre-merge-review-and-canary.md`
- AI-operable infrastructure catalog and execution contract: `docs/ai-infrastructure-runbook.md`
- Work on a feature branch; ordinary direct pushes to `main` are blocked by `.githooks/pre-push`.
- The hook uses PowerShell on Windows and platform-native `npm`/`docker` commands through the Node fallback on other operating systems.
- Before pushing the feature branch, run:
  - `npm run test:e2e`
  - Docker build only when `pipeline.config.json -> preMerge.dockerEnabled` is `true` (currently `false`)
- Open a PR into `main`; do not merge until `PR Validation / Pre-Merge Gate` and `AI Review Gate / Current Head Review` are green.
- Use Codex or Claude for current-head review, resolve findings by human judgment, then record the reviewed SHA with `npm run review:ai:mark -- --pr <number> --reviewer <codex|claude>`.
- Claude review remains free-first/manual through `@claude review once`; no Anthropic API workflow or secret is required.
- Human judgment remains the merge authority.
- Pull Claude PR comments dynamically with `npm run review:claude:pull -- --pr <number>` instead of copy/pasting review text into chat
- This private repository cannot enable GitHub server-side branch protection on the current plan. The tracked hook and visible checks enforce the process locally; GitHub Pro or a public repository is required for a hard remote merge lock.
- Jenkins remains present for existing/local validation, but it is out of scope for the current GitHub-first merge gate
- GitHub Actions includes:
  - `ai-review-gate.yml` for current-head Codex/Claude review evidence
  - `pr-validation.yml` for pull requests — **4 shards × 4 workers** on the host, aggregated into one `Pre-Merge Gate` check
  - `main-validation.yml`, on manual dispatch — full regression **4 shards × 4 workers** in the shared Docker runner
  - `post-merge-canary.yml` for the bank's ready check and the short bank canary after a PR is merged into `main`
  - `daily-regression.yml` for scheduled daily regression at `05:17 UTC`, with the Python suite beside it (`python-tests.yml`, called as is)
  - `python-tests.yml` for the Python suite, by hand or from the daily regression; never on a pull request
  - `publish-playwright-runner.yml` for publishing the shared Playwright runner image to GHCR
  - `publish-bank-images.yml` for publishing the bank's and the Insights service's images to GHCR, named by their commit; after every merge, or by hand
- **Parallelism + sharding gate:** `PR Validation` runs formatting plus the full Playwright suite split into **4 shards × 4 workers** on the host (`--shard=<n>/4 --workers=4`, blob reporter); a final `Pre-Merge Gate` job aggregates formatting and all 4 shards into the single required check. That job is deliberately one step with no network: it used to also merge the shard blobs into an HTML report, and went red twice on GitHub's artifact storage while every test had passed. `Main Branch Validation` runs the same suite **4 shards × 4 workers** in the shared Docker runner. Execution is both parallel (workers) and distributed (shards) — details in `obsidian-vault/09 Infrastructure and CI Map.md`.
- Host PR validation (kept by hand), the post-merge canary, the other jobs and the app image run on Node 26 since 2026-11-06 (briefly pinned to Node 20 while Playwright 1.59's browser installer stalled on Node 24; Playwright 1.61.1 resolved it)
- GitHub post-merge canary checks out the merged revision, builds the bank's pages (`npm run build`), starts the app on the runner, probes the bank's ready check `/api/bank/health/ready`, and runs the bank canary, `npm run test:canary`, with `--retries=0 --trace=retain-on-failure` (a failed test keeps its recording); setting `postMerge.dockerEnabled` to `true` restores its Docker runtime
- The scheduled GitHub Actions daily regression uploads artifact reports only and does not commit generated report files back into the repo

## Important Paths

- `server.js`: route mapping, the back office's API, and the test hooks
- `services/insights/`: the Insights service (`server.js`, `insights.js`, its own `Dockerfile`); `bank/insights.js` is the bank's side of it, `scripts/dev-all.js` starts both on the PC, and `scripts/k8s-deploy.js` builds and deploys both images to the kind cluster
- `argocd/` and `gitops/`: ArgoCD for the local cluster (its vendored manifest, version and SHA256, our setting and its screen's address), the one object that tells it what to deploy, and `gitops/bank/`, which takes the manifests from `k8s/` and names the bank's version in one line (`scripts/bank-version.js` changes it) and holds the fingerprints that restart the pods when only a setting or the secret changes (`scripts/gitops-checksums.js`, run by the commit hook); `terraform/modules/argocd` and `terraform/modules/gitops` apply them, `scripts/k8s-argocd.js` helps with the first sign-in. Self-heal and prune are on, and `gitops/project.yaml` limits what ArgoCD may deploy; `tests/gitops/` (7 tests, `npm run k8s:gitops:test`, `config/playwright.gitops.config.ts`) verifies them and the rollback on the running local clusters, each test on an application, a project and a Git server of its own (`framework/helpers/gitopsApp.ts`), and never runs in CI
- `k3d/` and `gitops/staging/`: the second local cluster, staging (k3s, pinned by version and digest in `k3d/staging.yaml`), what ArgoCD may do in it (`k3d/argocd-access.yaml`), and the overlay that names its version; `scripts/k8s-staging.js` starts it, introduces it to ArgoCD and takes it down (`npm run k8s:staging:up`, `:test`, `:k9s`, `:down`), and `npm run k8s:promote` (`scripts/bank-version.js`) moves its version
- `sealed-secrets/`: the controller that opens the secrets Git holds sealed (vendored, with its version and SHA256) and the certificate that seals them; `scripts/seal-secret.js` makes and seals one (`npm run k8s:seal`), `terraform/modules/sealed-secrets` gives each cluster the private key, which stays in the git-ignored `gitops/.sealing-key/`
- `mobile/`: the phone app (`App.tsx` and its tabs, `src/screens/`, `src/api.ts` and the other API files, `src/webPages.ts`); `framework/mobile/` holds its WebdriverIO settings (`wdio.conf.ts`), the run's own bank, the result block, the page objects (`pom/`, one per screen) and the shared steps (`steps.ts`); `scripts/mobile/test.js` builds the app, starts the emulator and runs the tests
- `mobile-runner/`: the test runner's phone app (`App.tsx` and its six tabs, `src/screens/`, `src/api.ts` for the runner's calls, `src/store.ts` for what the app knows, `src/catalog.ts` and `src/runs.ts` for the runner page's own names and rules, `src/components/`); its tests' helpers are in `framework/mobile/`: `wdio.runner.conf.ts`, `runnerServer.ts` (a runner for one test), `relay.ts` (stands between the phone and the runner: counts the app's calls, and cuts the line for the no-connection tests), `runnerApi.ts`, `runnerApp.ts`, and in `runner/` the page objects (`pom/`, one per screen) and the shared steps (`steps.ts`)
- `framework/helpers/processReady.ts` (and `scripts/ready-line.js` for the plain-JavaScript scripts): waits for a program a test started to print its ready line, never by the clock; `framework/helpers/pageLoaded.ts`: waits for a page's data by its test ids, its Loading… lines and its own requests. The iron rule against flaky tests (no fixed wait, no `networkidle`, no forced click) is guarded by `tests/e2e/infra/no-flaky-waits.spec.ts`
- `framework/helpers/testData.ts`: `PASSWORD`, `uniqueEmail` and `uniqueRunKey`, shared by the Playwright and the phone tests (`framework/helpers/bank.ts` passes them on)
- `framework/python/bank_sdk/`: the bank's Python SDK (`BankClient`, `BankApiError`), used by `tests/python/test_insights_api.py`
- `web/src/pages/`: the bank's pages (Orders, Users, ProductDetail and Account carry the AI agents' demo surfaces)
- `framework/agents/`: deterministic recovery, diagnosis, validation, repair, local bug reporting, real LLM self-healing, and Obsidian memory agents grouped by responsibility
- `framework/agents/llm/`: bounded `SelfHealingLlmAgent` plus the opt-in `OpenAiSelfHealingProvider`
- `framework/agents/obsidian/`: `ObsidianMemoryAgent` for vault healing logs, workspace-state session logs, and task-result updates; `ObsidianCloseoutAgent` for changed-file documentation gating and closeout reports
- `framework/agents/reporting/`: local-only bug reporting agent, scenario catalog, and tracker adapter boundary
- `framework/agents/recovery/pageProfiles/`: page-level action intents for shared healing behavior
- `framework/agents/validation/contracts.ts`: reusable page contracts used by `PageValidationAgent`
- `framework/agents/repair/`: `PatchPlanner`, `PatchApplier`, `RepairVerifier` — QA/staging-only repair flow
- `framework/orchestrator/`: `IncidentRouter`, `AgentRegistry`, `PolicyEngine`, `ExecutionPlanner`
- `framework/memory/IncidentMemoryStore.ts`: local deterministic incident history
- `framework/pom/`: the page objects, one per screen, grouped by section of the bank; Home, Orders, Users, Product and Account are self-healing (`SelfHealingPage.ts`)
- `framework/api/`: the typed API client, one class per area of the bank, matching `bank/openapi.json`
- `scripts/test-runner/`: pipeline side of the runner — flow discovery, the committed flow catalog, plan resolution, the shard executor, and the `gh`-based dispatch CLI
- `test-runner/`: the standalone Test Runner web app (own server, own UI, own login/sign-up, own Dockerfile). Independent of `server.js`
- `.github/workflows/remote-test-runner.yml`: the GitHub-hosted runner (plan, sharded matrix, merged report)
- `.github/workflows/flow-catalog.yml`: refreshes and commits the flow catalog on every push to `main`
- `framework/fixtures/baseTest.ts`: fixture-backed page object access used by the UI-facing tests
- `framework/data/scenarioPayloads.ts`: reusable API payloads for positive and negative coverage
- `framework/reporting/scenarioArtifacts.ts`: explicit scenario report, screenshot, and ownership-tracked trace writing
- `scripts/bug-reporting/`: standalone local bug-report runner and additive validation script
- `pipeline.config.json`: root pipeline policy; `preMerge.dockerEnabled` and `postMerge.dockerEnabled` independently restore Docker for each stage (both currently `false`)
- `.claude/agents/`: the six QA agents — official `playwright-test-{planner,generator,healer}` + custom `playwright-test-{senior-leader,diagnostician,reporter}`
- `tests/e2e/auth.setup.ts`: mints the back-office Admin session for real `storageState`, consumed by the `authenticated` Playwright project
- `tests/e2e/generated/`: home for official-agent (generator) output; run with `npm run test:generated`
- `specs/`: planner output (test plans)
- `md/PORTABLE_AGENT_ADOPTION_GUIDE.md`: workspace-agnostic guide for adopting these agents anywhere
- `tests/backend/` and `tests/e2e/`: the Playwright suites, one folder per test type (`981` Playwright tests across the `default`/`authenticated`/`setup` projects, plus `18` Vitest component/unit tests under `web/src/`; the live OpenAI proof and the healer-demo fixme are skipped unless explicitly enabled)
- `obsidian-vault/Snapshots/`: point-in-time session-state snapshots for cold resume across sessions or agent handoffs (write via the `/snapshot` skill)
- `obsidian-vault/STATUS.md`: the latest session status, rewritten by `/docs` and read back by `/recall` at the start of the next session
