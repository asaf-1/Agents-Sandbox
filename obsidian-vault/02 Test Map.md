# Test Map

## Test Folder Contract

One folder per type since 2027-01-01 (before, most of them sat together in one mixed folder). Counts are of that day:

- `tests/backend/api/` (318 tests, 47 files)
  - the bank's API: REST, GraphQL, health, and the OpenAPI contract; no browser
- `tests/e2e/smoke/` (47)
  - one test per screen: it renders, every part is in place, and nothing fails in the page, the console or the network; nothing is pressed
- `tests/e2e/sanity/` (71)
  - one test per screen: its buttons, drop-downs, dialogs and links are pressed and each does what it says; the bank canary is here
- `tests/e2e/functional/positive/` (215)
  - journeys and features that succeed
- `tests/e2e/functional/negative/` (109)
  - refusals, wrong input, outages, and the planted bugs; each planted-bug spec arms one flag per `runKey` (see `docs/react-surface-defects.md`)
- `tests/e2e/non-functional/` (9)
  - accessibility, latency, phone size, and render quality
- `tests/e2e/infra/` (161)
  - the repository's own checks; they read files and start no browser
- `tests/e2e/scenarios/`
  - recovery, diagnosis, validation, and self-healing stories that demonstrate agent behavior
- `tests/e2e/generated/`
  - specs produced by the `playwright-test-generator` agent off the seed; one generated spec per plan item

How every test is built, and the checks that hold it:

- **Page objects:** one per screen, shared by every test of that screen (`framework/pom/`). A test never looks up an element by itself; `tests/e2e/infra/screen-tests.spec.ts` checks it, and that every screen has a smoke and a sanity test.
- **API calls:** through `framework/api` (`new BankApi(request)`); `tests/e2e/infra/bank-api.spec.ts` checks that it matches `bank/openapi.json` and that no test writes an address by hand.
- **Left on purpose:** `functional-negative.spec.ts` looks for the Refresh button by its words, for the healer; the AI agents' scenarios look for parts that are not there, because healing them is the test.

The phone app's tests live in `tests/mobile/` (since 2026-12-13): Appium with WebdriverIO and Mocha, not Playwright, so `npm test` never loads them. Since 2027-01-01 they sit in folders by type, like the website's: `smoke` (9: one test per section opens every screen), `sanity` (34: one per screen), `functional/positive` (12), `functional/negative` (11) and `non-functional` (14: how the app behaves on a phone). Their 34 page objects are in `framework/mobile/pom/`, the shared steps in `framework/mobile/steps.ts`, the looks at a screen in `look.ts`; they run on an Android emulator on the PC with `npm run test:mobile` (80 tests in 40 files, about 25 minutes; `test:mobile:smoke`, `:sanity`, `:functional` for one type. The 37 from before: the keyboard on all 13 forms (`keyboard.spec.ts`, 3), sign-in, sign-up, a new customer's whole way and every mistake in the form (`new-user.spec.ts`, `new-user-negative.spec.ts`), the five planted bugs about signing up and existing users (`signup-bugs.spec.ts`), Home, history scroll, transfer and keyboard, cards, the back button, rotation, background and reopen, no network, links, permissions, a planted bug, screen readers, a coin buy, scrolling that must not refresh (`refresh.spec.ts`), and an app too old for the bank, `app-version.spec.ts`, which starts a second bank of its own with `BANK_OLDEST_APP_VERSION`), each run on a bank of its own with its Insights service and each test on a cleared app, and never on the PR gate. Three more are in Python (`tests/mobile/test_phone.py`, Appium's Python client with pytest, `config/pytest-mobile.ini`), run with `npm run test:mobile:py`. The gate reads files only: `tests/e2e/infra/mobile-app.spec.ts` (6 for the bank app, two of them since 2026-12-20: only the live build has the live address, and no test or workflow touches a live app; the fourth since 2026-12-15: the app's version in `mobile/app.json` is one its bank serves and every call sends it) a phone rule in `result-block.spec.ts`, and two in `screen-tests.spec.ts` since 2027-01-01 (every screen has a page object, a smoke and a sanity test; no test finds a part by itself, and every id is one the app gives). The bank's side of the versions is `tests/backend/api/api-bank-app-version.spec.ts` (5: status names `oldestAppVersion`, no header and the oldest or a newer version are served, an older one gets 426 `APP_TOO_OLD`, status and health still answer it, a bad header gets 400). Since 2026-12-25 `scripts/mobile/test.js` keeps the emulator's Play Store off while either app's tests run (its background update of Android's WebView closes every app that uses it, in the middle of a test), and `bringAppBack` waits until the app itself is on the screen.

The test runner's website has 110 tests of its own in `tests/runner/` (`npm run test:runner`, about a minute and a half on the PC, never on GitHub), in folders by type since 2027-01-01: `api` (20: accounts in a database, app versions, start codes, who may read the reports), `smoke` (8, one per screen), `sanity` (9, one per screen and one for the header and tabs), `functional/positive`, `functional/negative`, `non-functional` (axe) and `unit` (the triage rules). One type with `test:runner:smoke`, `:sanity` or `:functional`. Its 8 page objects, with the header and the question before a run, are in `framework/runner/pom/`, its API calls in `framework/runner/RunnerApi.ts`, the shared steps in `framework/runner/steps.ts`. A test that changes something, or reads the starter runs of Reports and Triage, has a runner of its own (`framework/runner/ownRunner.ts`, a tenth of a second).

The test runner's phone app (`mobile-runner/`, since 2026-12-20) has 57 Appium tests under `tests/mobile-runner/`, run with `npm run test:mobile:runner` (about 22 minutes on the PC, never on the PR gate; `:smoke`, `:sanity`, `:functional` for one type), in folders by type since 2027-01-01: `smoke` (5), `sanity` (14: one per screen, and one for the tabs and the running line), `functional/positive` (14), `functional/negative` (9) and `non-functional` (15). Their 12 page objects are in `framework/mobile/runner/pom/`, the shared steps in `framework/mobile/runner/steps.ts`. The 38 from before: the keyboard on every typing screen (3, `keyboard.spec.ts`), a runner that is still waking up (1, `waking-up.spec.ts`), sign-in (4), sign-up (3), a new person's whole way and every mistake in the form (2, `new-user.spec.ts`, `new-user-negative.spec.ts`), an account that lasts through a restart and works on the website too (1, `kept-accounts.spec.ts`), starting a run that passes and one that fails (2), cancel (1), the console output (2), Users for an administrator only (2), the back button on every screen (4), rotation (2), background and reopen (2), no connection (2), search (2), the six tabs' size (1), an app too old for the runner, on opening and while signed in (2, `app-version.spec.ts`, each on a runner with `TR_OLDEST_APP_VERSION`), and a scroll that never refreshes while a pull does (2, all 8 screens that load something). Each test starts its own runner in stub mode (`framework/mobile/runnerServer.ts`) and its own users; a relay (`relay.ts`) stands between the phone and that runner to count the app's calls and to cut the line. The runner's side of the versions is `tests/runner/api/runner-app-version.spec.ts` (5). The gate reads files only: 4 checks in `tests/e2e/infra/mobile-app.spec.ts` (the runner page's menu against the app's screens, the app's calls against the routes in `test-runner/server.js`, the ignore files and the one address, the app's version against the oldest the runner serves), two in `screen-tests.spec.ts` and the phone rule in `result-block.spec.ts`.

Signing up has the same whole way tested in all four products: the bank's website (`tests/e2e/functional/positive/react-bank-new-user-flow.spec.ts`, UI only), its app (`tests/mobile/functional/positive/new-user.spec.ts`), the test runner's website (`tests/runner/functional/positive/runner-new-user.spec.ts`) and its app (`tests/mobile-runner/functional/positive/new-user.spec.ts`). Accounts kept in a database are `tests/runner/api/runner-accounts-database.spec.ts` (12, and one on the website in `runner-accounts-website.spec.ts`): real runners that stop and start on a real Postgres inside the test (`framework/helpers/pgliteServer.ts`), never Neon. The runner's own suite is 110 (`npm run test:runner`).

Component/unit tests for the React surface live under `web/src/**/*.test.tsx` (Vitest + Testing Library + MSW); run with `npm run test:unit`. Opt-in visual snapshots live in `tests/visual/` (`npm run test:visual`, separate config, excluded from the gated suite): the Orders page against its saved picture in `visual.spec.ts-snapshots/` (`win32` for the PC, `linux` for GitHub), with the moving price strip covered.

The GitOps tests live in `tests/gitops/` (since 2026-12-27, 7 tests, under a minute): `npm run k8s:gitops:test` (`config/playwright.gitops.config.ts`) on the local cluster from `npm run k8s:tf:up`, never in CI. A change by hand is put back, something deleted comes back, what leaves Git leaves the cluster, and a bad version with ArgoCD's rollback. The second cluster, staging, is repaired too (skipped when it is not up), and the bank's project refuses another repository, another namespace and a plain Secret (`bank-project.spec.ts`). Each test has a namespace, a small Git server, an ArgoCD project and an Application of its own, under the bank's own sync policy and rules (`framework/helpers/gitopsApp.ts`); the bank is only read.

New specs should go into the category that matches their main purpose. Do not recreate flat top-level spec files or placeholder folders.

The two top-level files `tests/e2e/auth.setup.ts` (Admin storageState mint) and `tests/e2e/seed.spec.ts` (agent seed page) are deliberate exceptions — they are project/agent infrastructure, not category specs.

## Page-Level Rule

- UI-facing tests should use page objects injected from `framework/fixtures/baseTest.ts`.
- Interactive page behavior should live in the page object, not inside each test.
- Each important page should have a page profile under `framework/agents/recovery/pageProfiles/`.
- Dedicated stale-locator scenarios may still use raw broken selectors on purpose.

## Iron Rule: No Shared Data (2026-12-08)

- No two tests share data, whatever their type (Playwright UI/API/GraphQL, UI-only, Python, k6, bug hunt, visual), and neither do two copies or two runs of one test.
- Each test makes what it changes: its own customer (`uniqueEmail` / `signUpCustomer`), its own shop product (`ownProduct` from `framework/helpers/bank.ts`, the `ownProduct` fixture in `framework/fixtures/resultBlock.ts` for UI-only specs, `own_product` in Python, `ownProducts()` in k6), its own run key (`uniqueRunKey`, never a fixed string or `test.info().testId`).
- Seeded data is read-only: the shop's 48 products (`sku-001`…`sku-048`) and the demo people may be read, never changed.
- The products come from the test hook `POST /api/bank/test/products` (off when `NODE_ENV=production`); they never show in the catalogue lists.
- Guarded by `tests/e2e/infra/no-shared-data.spec.ts`, which reads every test file of every kind.

## Iron Rule: Nothing That Can Flake a Test (2026-12-13)

- No fixed wait anywhere in tests, helpers, scripts or workflows: no `waitForTimeout`, no `setTimeout` used to wait, no `sleep`, `time.sleep`, `Start-Sleep` or shell `sleep N`; no `networkidle`; no `click({ force: true })` or any forced action.
- Wait for the real thing: an element (`expect(...).toBeVisible()`), an answer (`waitForResponse`), a program's ready line (`framework/helpers/processReady.ts`, `scripts/ready-line.js`), a page's data (`waitForTestIds`, `waitForPageData`, `waitForRequestsSettled` in `framework/helpers/pageLoaded.ts`), the page's own frames, or Playwright's clock for the page's timers (`page.clock`).
- A deadline is fine (a timer that only ends a wait the real event wakes), and so is k6's `sleep()`, a pretend person's pause that shapes the load.
- Guarded by `tests/e2e/infra/no-flaky-waits.spec.ts`, which reads every test, framework, script and workflow file. The few waits on outside things (retry pauses for Docker Hub, GitHub, Neon and release sites; the GIF recorder's pacing; the k8s canary's Insights probe) are listed there by file, each with why, and the guard fails when one is no longer needed.

## Load-Bearing Render Contracts (do not break with CSS/markup changes)

These are asserted by tests; visual changes must preserve them (see [[Tasks/010 CSS Polish]] and `docs/css-polish-plan.md`):

- **Broken-product overlap geometry:** `.product-layout--broken` absolutely positions `[data-testid="product-price"]` and `[data-testid="buy-button"]` so their bounding boxes intersect — `dynamic-content-validation`, `page-contract-validation`, `functional-negative`, and `failure-classification` assert the overlap.
- **`[hidden]` semantics:** `.error-card[hidden]` / `.loading-card[hidden]` → `display:none`; tests toggle these and assert `toBeHidden` / `toBeVisible`.
- **Numeric price finiteness + forbidden tokens** (`NaN` / `undefined` / `null`) in the broken-state render.
- Rule: CSS may change color / type / spacing / state only — never rename a test-locked `data-testid` / id / role / text, and never alter the overlap geometry.

## Main Commands

- Full regression: `npm run test:e2e`
- NPM alias: `npm test`
- Regression alias: `npm run test:regression`
- Smoke, every screen: `npm run test:smoke`
- Sanity, every screen: `npm run test:sanity`
- All the API tests: `npm run test:backend`
- Bank canary (both canaries run it after a merge): `npm run test:canary`
- Load tests (k6, never a deployed site): `npm run k6:baseline`, `k6:load`, `k6:stress`, `k6:spike`, `k6:soak`, `k6:breakpoint` (`tests/k6/`, run by `scripts/k6/run.js`); on GitHub only from the test runner's Performance (k6) suites, by hand
- Phone app (Appium, an Android emulator, this PC only): `npm run test:mobile`, or `npm run test:mobile:headed` to watch the emulator; one type with `npm run test:mobile:smoke`, `:sanity` or `:functional`; one file with `npm run test:mobile -- --spec tests/mobile/<folder>/<file>.spec.ts`; the Python ones with `npm run test:mobile:py`
- Test Runner app (same emulator): `npm run test:mobile:runner`, or `npm run test:mobile:runner:headed`; one type with `npm run test:mobile:runner:smoke`, `:sanity` or `:functional`; one file with `npm run test:mobile:runner -- --spec tests/mobile-runner/<folder>/<file>.spec.ts`
- Functional positive: `npm run test:functional:positive`
- Functional negative: `npm run test:functional:negative`
- Non-functional quality, accessibility included: `npm run test:nonfunctional`
- API contract governance: `npm run test:contract`
- UI healing scenario: `npm run test:ui-heal`
- Flaky network recovery scenario: `npm run test:flaky`
- API diagnosis scenario: `npm run test:api`
- Dynamic validation scenario: `npm run test:dynamic`
- Generic self-healing scenario: `npm run test:generic-healing`
- Page-contract validation scenario: `npm run test:page-contracts`
- Classification and patch-proposal scenario: `npm run test:classification`
- Real Obsidian/self-healing agent proof: `npm run test:real-agent`
- Headed run: `npm run test:e2e:headed`
- UI mode: `npm run test:e2e:ui`

## Coverage Matrix

### Sanity

- `tests/e2e/sanity/sanity-smoke.spec.ts`
- Covers landing-page load, health check, stable dashboard orders, and the valid product page
- Uses the shared page-object fixtures and page-level self-healing methods
- Use it when you need the fastest confidence check
- Success looks like one fast green spec and no unexpected navigation or API errors

### Functional Positive

- `tests/e2e/functional/positive/functional-positive.spec.ts`
- Covers healthy API responses, valid user creation, stable dashboard load, and valid product rendering
- Uses the shared page-object fixtures and page-level self-healing methods
- Use it to prove the happy path works end to end
- Success looks like `201` user creation, stable orders, and a valid page-validation result

### Functional Negative

- `tests/e2e/functional/negative/functional-negative.spec.ts`
- Covers missing stale selectors, `400` validation errors, `500` type mismatch handling, flaky dashboard failure state, and broken product rendering
- Use it to prove the system fails in the expected way
- Success looks like the intended failures being observed and asserted correctly

### Non-Functional

- `tests/e2e/non-functional/non-functional-quality.spec.ts`
- Covers local latency budgets, responsive/mobile rendering, slow-mode degradation, and broken render quality detection
- Use it when the discussion moves beyond pure correctness into quality
- Success looks like healthy paths staying under local budgets and broken states being detected deliberately

### API Contract Governance

- `tests/backend/api/api-contract-governance.spec.ts`
- Covers the contract of the bank's health checks, `orders`, a new back-office user, `products` and one product, and the bank's validation error (since 2026-11-20; it covered the original demo site's API before)
- Use it to show 2026-style contract governance and schema drift protection
- Success looks like response shapes matching the expected contract on both positive and negative API cases

### Scenario Demonstrations

All of them run on Sandbox Bank's own pages since 2026-11-20 (before, on the original demo site):

- `tests/e2e/scenarios/ui-change-healing.spec.ts`
  - proves the recovery router heals the planted HEAL fault `ordersRefreshLabel` (Refresh renamed Reload on `/app/orders`)
- `tests/e2e/scenarios/flaky-network-recovery.spec.ts`
  - two orders 503s, one more than the page's own retry, injected by route; the network agent presses Retry
- `tests/e2e/scenarios/api-error-diagnosis.spec.ts`
  - proves deterministic RCA by checking `GET /api/products` against its schema with the planted `productSchemaDrift` armed (price as text: `api-contract-drift`)
- `tests/e2e/scenarios/dynamic-content-validation.spec.ts`
  - a product page as it is, and in the AI agents' broken state (`productRenderBroken`: a `"NaN"` price drawn over the buy area)
- `tests/e2e/scenarios/generic-self-healing.spec.ts`
  - proves the generic locator healer works for a button (Orders' Refresh), a link (Home's Orders) and an input (Users' search)
- `tests/e2e/scenarios/page-contract-validation.spec.ts`
  - proves reusable page contracts across the bank's Home, Orders, Users, Sign-in status and Product pages
- `tests/e2e/scenarios/failure-classification-and-patch-proposal.spec.ts`
  - proves deterministic UI/API classification and permanent-fix proposals
- `tests/e2e/scenarios/policy-engine.spec.ts`
  - proves QA, staging, and production policy gating for auto-mitigation
- `tests/e2e/scenarios/execution-planner.spec.ts`
  - proves deterministic strategy ordering and diagnosis-only escalation branches
- `tests/e2e/scenarios/incident-memory-and-evidence.spec.ts`
  - proves incident memory persistence and evidence artifact collection
- `tests/e2e/scenarios/failure-classifier-expansion.spec.ts`
  - proves the expanded auth, RBAC, modal, navigation, timeout, empty-state, and delayed-data classifier branches
- `tests/e2e/scenarios/advanced-locator-healing.spec.ts`
  - proves row-menu, menu item, dialog select, dialog button, opener and dialog field locator healing on `/app/users`; the save requests are caught by route, so the shared user list never changes
- `tests/e2e/scenarios/repair-flow.spec.ts`
  - proves the QA-only repair agents (`PatchPlanner`, `PatchApplier`, `RepairVerifier`) plan, apply, and verify a patch and that production environments are skipped
- `tests/e2e/scenarios/real-agent-proof.spec.ts`
  - proves the bounded `SelfHealingLlmAgent` can recover the renamed Refresh button against the live app, the `ObsidianMemoryAgent` can write healing/task/workspace vault notes, the `ObsidianCloseoutAgent` can gate documentation closeout from changed files, and the live OpenAI provider path is available as an opt-in smoke
  - ⚠️ **Only vault-HARD spec:** the `updateTaskResult` test does `fs.writeFile` into `obsidian-vault/Tasks/` with no `mkdir` (`:174-212`), so a missing `Tasks/` dir fails this plus the pre-push / PR / main gates. `Tasks/` is git-tracked so a clean checkout is green. Detail in [[08 Vault Dependency Map]].
- `tests/e2e/scenarios/auth-session.spec.ts` (4 tests, `authenticated` project)
  - proves the back-office sign-in on `/app/account` works as positive controls and lights the `auth-or-session` classifier category: sign in from the form and see who is signed in, reject wrong credentials with an inline error, see the storageState Admin's session, and have an expired session show the sign-in-again state
  - arms drift per-test under its own `runKey` (`test.info().testId`) and opens the page with it; `afterEach` clears that one `runKey` only (never a full reset, which would clobber the shared Admin session under `fullyParallel`)
- `tests/e2e/scenarios/rbac.spec.ts` (5 tests, `authenticated` project, serial)
  - proves role gating on the user APIs and lights the `permissions-or-rbac` classifier category: Viewer cannot create a user (403 `RBAC_FORBIDDEN`), Editor cannot delete (403 requiring Admin, with no flag armed), Admin can create and delete (positive control), and the bank's audit log is forbidden for a customer and Support and open to its Admin
  - INTENTIONAL OVER-PERMISSION DEFECT: with `rbacBug=editor-delete` armed, the `DELETE /api/users/:id` wrongly returns `200` for an Editor when it SHOULD be `403`; this is the `playwright-test-reporter` agent's target — the test asserts the buggy `200` so the by-design defect is observed and gets filed as a local bug, not healed
  - drives roles via `POST /api/test/set-session` and arms `rbacEnforce`/`rbacBug` per the test's own `runKey`; serial so the file's create-user calls never race
- `tests/e2e/sanity/back-office-pages.spec.ts`
  - smoke coverage for the bank's Orders, Users and Sign-in status pages and their page contracts

### Setup, Seed, and Generated

- `tests/e2e/auth.setup.ts` (`setup` project)
  - mints a real back-office Admin session via `POST /api/test/set-session` and persists it as storageState to `.artifacts/auth/admin.json`; the `authenticated` project depends on this and loads the cookie through `use.storageState`
  - intentionally does NOT reset — a broad reset could race `default`-project specs running in parallel
- `tests/e2e/seed.spec.ts` (`default` project)
  - the seed page for the official Playwright agents (planner / generator / healer); leaves the app on a known, warm, clean home page so the MCP `setup_page` path can drive a deterministic live page
  - side-effect-only: it probes the bank's ready check and warms `/app`, with no business assertions; it must stay 50 lines (`/push` checks)
- `tests/e2e/generated/` (`default` project)
  - output folder for the `playwright-test-generator` agent; one generated spec per plan item
  - currently holds `orders-refresh-after-relabel.spec.ts`, the stale-label healer demo on the bank (the planted `ordersRefreshLabel` renames Refresh to Reload), marked `test.fixme()` so it is SKIPPED in CI and kept green until the healer demo is run

## Project Split

- `setup` — runs only `auth.setup.ts` to mint the Admin storageState
- `authenticated` — runs the `auth-session` and `rbac` specs logged-in via the saved storageState; depends on `setup`
- `default` — runs everything else storageState-free, preserving the existing no-auth suite (ignores `auth.setup.ts`, `auth-session.spec.ts`, and `rbac.spec.ts`)

## Current Fixture Model

- `framework/fixtures/baseTest.ts` injects:
  - `homePage`
  - `dashboardPage`
  - `productPage`
  - `userManagerPage`
  - `ordersPage`
  - `adminPage`
  - `profilePage`
  - `settingsPage`
  - `loginPage`

When a new UI-heavy page is added, extend the fixture model instead of scattering raw interactive locators through the tests.

## Execution Notes

- Base URL: `http://127.0.0.1:4173`
- The Playwright config starts `node server.js 4173`
- Scenario artifacts are written to `.artifacts/scenarios/<scenario>/`
- Test run output is written to `.artifacts/test-results`
- HTML reports are written to `.artifacts/playwright-report`
- The current full suite count is `981` tests across the `setup`, `authenticated`, and `default` projects (979 passed / 2 skipped); the skips are the live OpenAI smoke (unless `RUN_LIVE_OPENAI_AGENT_TEST=true` and `OPENAI_API_KEY` are set) and the `test.fixme()` stale-CTA healer demo in `tests/e2e/generated/`
- Auth storageState is written to `.artifacts/auth/admin.json` by the `setup` project

## Exact Commands

### Run the whole workspace

```powershell
npm.cmd run test:e2e
```

Use this for full regression. Success looks like 979 deterministic tests passing with 2 skipped by default (the live OpenAI smoke and the `tests/e2e/generated/` stale-CTA healer demo), and the HTML report under `.artifacts/playwright-report/`.

### Run the category suites

```powershell
npm.cmd run test:sanity
npm.cmd run test:functional:positive
npm.cmd run test:functional:negative
npm.cmd run test:nonfunctional
npm.cmd run test:contract
```

Use these when someone asks for coverage by category instead of one big suite.

### Run the scenario demos

```powershell
npm.cmd run test:ui-heal
npm.cmd run test:flaky
npm.cmd run test:api
npm.cmd run test:dynamic
npm.cmd run test:generic-healing
npm.cmd run test:page-contracts
npm.cmd run test:classification
npm.cmd run test:real-agent
```

Use these when you want a focused recovery, diagnosis, or validation demonstration.

### Run the Obsidian closeout guard

```powershell
npm.cmd run obsidian:closeout -- --title real-agent-closeout --summary "Documented and validated the current agent work"
```

Use this after code, test, README, vault, or agent behavior changes. It inspects changed files, writes a `Reports/Workspace/` closeout report, and exits non-zero when required README, memory, task-note, test-map, or workflow documentation is missing.

### Run the opt-in live OpenAI self-healing smoke

```powershell
$env:RUN_LIVE_OPENAI_AGENT_TEST='true'
$env:OPENAI_API_KEY='sk-your-real-key'
npx.cmd playwright test tests/e2e/scenarios/real-agent-proof.spec.ts --grep @live-openai
Remove-Item Env:RUN_LIVE_OPENAI_AGENT_TEST -ErrorAction SilentlyContinue
Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue
```

Use this only when you want to prove the real OpenAI provider call. Replace `sk-your-real-key` with an actual OpenAI API key; placeholder text is skipped. It is not part of the default regression gate. A passing live run writes visible vault evidence under `obsidian-vault/Reports/Healing/` and `obsidian-vault/Reports/Workspace/`.

### Show the generic self-healing layer live

```powershell
$env:PLAYWRIGHT_SLOW_MO='1000'
npx.cmd playwright test tests/e2e/scenarios/generic-self-healing.spec.ts --headed --workers=1
Remove-Item Env:PLAYWRIGHT_SLOW_MO -ErrorAction SilentlyContinue
```

Use this when you want to show button, link, and input healing in one browser run.

### Show the original stale CTA healing live

```powershell
$env:PLAYWRIGHT_SLOW_MO='1000'
npx.cmd playwright test tests/e2e/scenarios/ui-change-healing.spec.ts --headed --workers=1
Remove-Item Env:PLAYWRIGHT_SLOW_MO -ErrorAction SilentlyContinue
```

Use this when you want the simplest single-selector healing story.

### Show the flaky network recovery live

```powershell
$env:PLAYWRIGHT_SLOW_MO='1000'
npx.cmd playwright test tests/e2e/scenarios/flaky-network-recovery.spec.ts --headed --workers=1
Remove-Item Env:PLAYWRIGHT_SLOW_MO -ErrorAction SilentlyContinue
```

Use this when you want to show a real first-request failure and a recovery action that waits or refreshes based on page state.

### Open Playwright UI mode

```powershell
npm.cmd run test:e2e:ui
```

Use this when you want to step through traces, screenshots, and page state interactively.

### Run the optional local Docker check

```powershell
docker build -t ai-agentic-project-prepush .
```

Use this when `preMerge.dockerEnabled` is on or container-boundary validation is explicitly needed.
The tracked pre-push hook skips this build while that policy flag is off.

## Recommended Demo Flow

1. `npm.cmd run test:sanity`
2. `npx.cmd playwright test tests/e2e/scenarios/generic-self-healing.spec.ts --headed --workers=1`
3. `npx.cmd playwright test tests/e2e/scenarios/flaky-network-recovery.spec.ts --headed --workers=1`
4. `npm.cmd run test:classification`
5. `npm.cmd run test:page-contracts`
6. `npm.cmd run test:e2e`
7. Optional: `docker build -t ai-agentic-project-prepush .`

## CI Split

> **Authoritative CI / merge policy lives in [[09 Infrastructure and CI Map]].** CI is GitHub-first; Jenkins is out of scope unless the user reopens it.

- **Local pre-push gate:** `.githooks/pre-push` blocks the push unless `npm run test:e2e` passes; it also builds Docker when `preMerge.dockerEnabled` is true.
- **PR process gates:** `pr-validation.yml` runs formatting and full regression, and `ai-review-gate.yml` requires an attestation for the exact current head.
- **Merge authority:** the user explicitly approves merge after both PR checks pass and actionable findings are resolved.
- **Post-merge:** `post-merge-canary.yml` runs the bank's ready check + the bank canary (`test:canary`) on the exact merge revision, using host or Docker mode from policy; main and daily workflows remain broader signals.
- See [[09 Infrastructure and CI Map]] for per-workflow detail (triggers, permissions, artifacts).
