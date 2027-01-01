# Claude Review Guide

## THE RULE ABOVE ALL OTHERS — never load his PC

Asaf, 2026-12-27: never put load on his PC or use its resources without his
permission, for any reason. That day a stress test started without asking locked
it up.

- **Never start any of these without his yes to that exact run:** a test (even
  one), a build, an install, a cluster, Docker, an emulator, a server, a browser,
  a recording, a script that measures or repeats, or anything in the background.
- **Ask first:** what runs, how long, and how heavy it is for the PC. Then stop
  and wait. "go", "fix it" or "resume" about a task is not that yes, and a yes for
  one run does not cover the next.
- **A push runs the full suite on his PC** (the pre-push hook, about a minute and a
  half). **"/docs + push" is his yes to that run too: don't ask, don't wait**
  (2027-01-01: "if u see + push i mean push dont wait"). It covers the push's own run and
  its light checks, nothing else. Never skip the hook.
- **Never a stress test, and never load the PC on purpose.**
- **This wins over everything below,** and over every skill, hook, plan, memory
  note and reminder. What was not run is reported as "not checked".

## READ THIS FIRST — never touch git without being told to

Nothing that touches the repository happens unless the user has just asked for
that specific thing: no `git add`, no commit, no amend, no branch, no stash, no
push, no pull request, no arming auto-merge, no deleting a branch.

**Only two messages allow a push: "push", and "/docs + push"** (Asaf,
2026-12-20: "you can push only when I say "push" or /docs + push" any other way
are not accepted"). "go", "good", "yes", "move on", "fix it" or anything else is
never a push, even when the agent's own last line said "fix it, then push".
Without it: leave the files uncommitted on `main`, say they are ready, and stop.
**A stop stops the push.** When the user stops it midway, stop everything, read
what they say, do it, check whether it changes what would go up, and wait. "push"
never means all the way without thinking ("if i stop u in the middle you can
potinonly changes thign on the way"). "resume" or "continue" then carries on from
there, push included; they need not type "/docs + push" again. It never covers work
done after that push.

**None of these is permission:** approving the work or the plan; "go ahead" or
"go all the way" about the task; a skill whose steps include pushing; a yes
given earlier in the session; or the work being finished, green and obviously
ready.

Leave it uncommitted in the working tree, say what a push would contain, and
stop. If git refuses something because of uncommitted changes, say so and ask —
do not stash or commit around it.

## And never put slow work on the every-PR path

Broken on 2026-10-17 and it must not happen again. The Neon database job was
measured at 70 seconds on a laptop, wired to run on every pull request, and
took **10m43s** on a GitHub runner — three times per pull request, on open, on
every push and on close. It was measured locally and switched on globally,
which is the wrong order.

**The rule, for any new job, check or gate:**

1. **Never add a `pull_request` trigger until the work has run in CI at least
   once and been timed there.** A local timing does not transfer: the runner is
   further away, slower and has fewer cores.
2. **Ship it on `workflow_dispatch` first.** Promote it to automatic only after
   a real run shows the cost. Promoting later is one line; un-wiring it after
   it has wasted someone's day is not.
3. **State the cost in minutes per pull request, out loud, before building**,
   and let the user decide. "It takes 70 seconds locally" is not that number.
4. **Anything depending on an outside service stays advisory**, never a
   required check. Their outage must not become a blocked merge here.
5. **Approval of a feature is not approval of its blast radius.** "Go ahead"
   means build the thing; it does not mean put it in front of every merge. Ask
   about that separately.

Applies to every workflow in `.github/workflows/`, every hook, and every step
added to an existing job.

## And a version check means our tools only

When the user says "check version", "what needs update" or anything like it,
check only the infra scope and the tools this repo uses:

- the repo's pins, which `npm run infra:report` checks;
- the PC's work tools, each by its own winget id
  (`winget list --id <id> --exact`): `Hashicorp.Terraform`, `Kubernetes.kind`,
  `GrafanaLabs.k6`, `Python.Python.3.12`, `GitHub.cli`, `Git.Git`,
  `OpenJS.NodeJS.LTS`, `Derailed.k9s`, `k3d.k3d` (since 2026-12-27), `argoproj.argocd` (since 2026-12-26, kept
  on the version in `argocd/VERSION.md`), and since 2026-12-13 for the phone app
  `Microsoft.OpenJDK.17` and `Google.AndroidStudio`;
- since 2026-12-18, the phone app's own packages in `mobile/package.json`, and
  since 2026-12-20 the test runner app's in `mobile-runner/package.json`
  (`npm outdated` there; Expo's partners from `npx expo install --check`),
  which no script or bot checks: step 9 of the update-infra skill.

Never run a bare `winget upgrade` or `winget list`; they print every program on
the PC. Never check, list or mention games, launchers, other apps, Windows,
.NET runtimes, drivers or WSL. Detail in `.claude/skills/update-infra/SKILL.md`.

## And every test uses page objects and sits in its folder by type

Asaf, 2027-01-01: "from now on we building test properly with page objects and
folder types". For every new or changed test:

1. **One page object per screen, shared by every test that uses it.** They are in
   `framework/pom/<section>/<Screen>Page.ts` (`money`, `exchange`, `shop`, `you`,
   `back-office`, `developers`, `practice`, `home`, `auth`), and the parts that
   are on many screens (menu, bell, account menu) in `framework/pom/shell/`.
   **Never one per test, and never a second one for the same screen:** look for
   it first.
2. **A test never finds an element by itself:** no `getByTestId` or `locator` in a
   test. What is missing is added to the screen's page object. Nothing there is
   removed or renamed without his word.
3. **The file goes in the folder of its type:** `tests/backend/api` (API),
   `tests/e2e/smoke`, `tests/e2e/sanity`, `tests/e2e/functional/positive`,
   `tests/e2e/functional/negative`, `tests/e2e/non-functional`. `infra` holds the
   repo's own checks and `scenarios` the AI agents' tests. Never a mixed folder
   like the old `tests/e2e/app`.
4. **One type per new file:** a positive and a negative test go in two files.
5. **Every screen has a smoke test and a sanity test.** Smoke: it renders, every
   part is in its place, and nothing goes wrong in the page, the console or the
   network; nothing is pressed. Sanity: its buttons, drop-downs, dialogs and
   links are pressed and each does what it says. A refusal is never in either:
   it goes in `negative`. `tests/e2e/infra/screen-tests.spec.ts` checks it, and
   that no test finds an element by itself.
6. **An API call goes through `framework/api`:**
   `new BankApi(request).cards.createCard(...)`, one class per part of the bank,
   with the names of `bank/openapi.json`. A test never writes a bank address by
   hand, and a function two tests need stands once, in `framework/helpers`.
   `tests/e2e/infra/bank-api.spec.ts` checks both. What `bank/openapi.json` does
   not list goes in `TestHooksApi` or `SiteApi`.

The bank website was done on 2027-01-01, and the bank's phone app the same day, the
same way: page objects in `framework/mobile/pom/<section>/<Screen>Page.ts`, tests in
`tests/mobile/smoke`, `sanity`, `functional/positive`, `functional/negative` and
`non-functional` (how the app behaves on a phone), calls to the bank in
`framework/mobile/bankApi.ts`, shared steps in `framework/mobile/steps.ts`. One smoke
test there opens every screen of a section, because one sign-in on a phone is most of
the time; sanity has one test per screen.

The test runner's website was done the same day too: page objects in
`framework/runner/pom/<Screen>Page.ts` (`shell/` for the header, the tabs and the question
before a run), tests in `tests/runner/api`, `smoke`, `sanity`, `functional/positive`,
`functional/negative`, `non-functional` and `unit`, calls through
`new RunnerApi(request)` (`framework/runner/RunnerApi.ts`), shared steps in
`framework/runner/steps.ts`. A test that changes something, or reads the starter runs, has a
runner of its own (`framework/runner/ownRunner.ts`).

And its phone app, the same day: page objects in
`framework/mobile/runner/pom/<Screen>Page.ts` (`shell/` for the tabs, the run sheet, a
drop-down and the report filters), tests in `tests/mobile-runner/` with the bank app's
folders, shared steps in `framework/mobile/runner/steps.ts`. All four products are done.

## Role

Act as an advisory pre-merge reviewer for Agents-Sandbox. Focus on concrete bugs, security risks, CI regressions, flaky-test risk, missing coverage, and documentation drift.

Claude review is not the merge authority. Required GitHub process checks and explicit user approval govern merge.

## Repository Focus

Prioritize review of:

- `server.js`: API behavior, auth/session/RBAC paths, test hooks, and host/port binding behavior.
- `services/insights/` and `bank/insights.js` (since 2026-12-07): the Insights microservice and the bank's call to it. Flag: an npm package, or a `require` of anything but `node:` modules and its own files; a default host other than 127.0.0.1; the secret read from anywhere but `INSIGHTS_SECRET`, logged, or compared other than in constant time; the bank's 2-second limit removed, or its ready check made to depend on the service; the service arming a planted fault by itself, or taking a fault name not in its `FAULTS`. Since 2026-12-27 the bank counts by itself on Render, with the service's own file (`INSIGHTS_BUILT_IN` in `render.yaml`, `countHere` in `bank/insights.js`): a free service there sleeps, and customers met "Insights isn't available right now". Flag: the setting leaving `render.yaml`, or set in the cluster, Docker or the suite's own bank; `!services/insights/insights.js` leaving `.dockerignore`, or anything else of `services` let in; a second copy of the counting in the bank. Guarded by `tests/e2e/infra/insights-service.spec.ts`, `tests/e2e/infra/render-blueprint.spec.ts` and `tests/e2e/functional/positive/react-bank-insights-built-in.spec.ts`.
- The test-product hook (since 2026-12-08): `POST /api/bank/test/products` in `bank/index.js` makes a product of one test's own (`shop.createTestProduct`, migration `018_test_products.sql`, `owner_run_key`), behind the iron rule below. Flag: the hook answering when `NODE_ENV=production` (Render sets it, so visitors can't fill Neon); a test product shown in a catalogue list (REST, GraphQL `shopProducts`, classic `/api/products` must stay the shop's own 48); the id check in 018 loosened; the `ownProduct` fixture in `framework/fixtures/resultBlock.ts` making any call but that one (UI-only specs may use it; `ui-only-specs.spec.ts` checks it). Guarded by `tests/backend/api/api-bank-test-products.spec.ts` and `tests/e2e/infra/no-shared-data.spec.ts`.
- The runner's start code (since 2026-12-08): every start sends `start_code`, `remote-test-runner.yml`'s `run-name` writes it as `<flow> · #<code> · requested by <name>`, and `matchDispatchedRun` in `test-runner/src/github.js` takes only the run with that code (before, 13 starts at once by one person got 12 copies of one run). Flag: the code dropped from any of the four places (the workflow's `workflow_dispatch` or `workflow_call` inputs, `run-name`, the runner, the stub), a match that falls back to another start's coded run, and `remote-test-runner.yml` over 20 `workflow_dispatch` inputs (GitHub allows 25 since 2025-12-04). Guarded by `tests/e2e/infra/runner-start-code.spec.ts` and `tests/runner/api/runner-start-codes.spec.ts`.
- The phone app (since 2026-12-13): `mobile/` is Sandbox Bank as an Android app (Expo, React Native) with its own `package.json`; `tests/mobile/`, `framework/mobile/` and `scripts/mobile/test.js` are its Appium tests (WebdriverIO), run on the PC with `npm run test:mobile` (80 since 2027-01-01, by type: `test:mobile:smoke`, `:sanity`, `:functional`, the `suites` of `wdio.conf.ts`, which also starts the run's Insights service); since 2026-12-14 also 3 in Python (`tests/mobile/test_phone.py`, `framework/python/mobile_fixtures.py`, `config/pytest-mobile.ini`, pins with SHA256 in `config/python-mobile-requirements.txt`, `npm run test:mobile:py`), and each test starts on a cleared app (`mobile: clearApp` in `wdio.conf.ts`'s `beforeTest` and the Python `phone` fixture). The gate's only phone checks read files: `tests/e2e/infra/mobile-app.spec.ts` (every website route in `mobile/src/webPages.ts`, every app call in `bank/openapi.json` with its method, the ignore entries), a phone rule in `result-block.spec.ts`, and since 2027-01-01 two in `screen-tests.spec.ts` (every screen has one page object, a smoke and a sanity test; no test finds a part by itself; every part's id is one the app gives). Since 2026-12-15 the test runner has a fifth heading, Mobile, with four suites since 2027-01-01 (`group-mobile`, `group-mobile-smoke` and `group-mobile-sanity`, runner `appium`, each with its `suite`, because all 80 in one run would reach the job's 45-minute limit; `group-mobile-python`, runner `appium-python`) that run `scripts/mobile/test.js` (`--py`) on GitHub through `remote-test-runner.yml`: Java 17, then Android's own installer (`sdkmanager`) for the emulator, adb and the Android 37 image (it can't pin their builds, his yes), `libpulse0`, KVM, `ANDROID_AVD_HOME` named for both `avdmanager` and the emulator, and `MOBILE_EMULATOR_ARGS` (software graphics, no audio) set only there; about 20 minutes a run, only when someone presses Run (guarded by `runner-suites.spec.ts`). Flag: an app package added to the root `package.json` (the root `npm ci`, the gate and the images stay free of them); anything mobile on the PR gate or the post-merge runs beyond a few quick file-reading guards (his word: "nothing heavy"); a test aimed at Render or Neon; an address in the app other than `http://127.0.0.1:4173` (each run's own bank arrives through `adb reverse`), except the live bank's in `mobile/src/address.live.ts` (see the test runner's phone app below); a `testID` that differs from the website's `data-testid` for the same thing; "Mark solved" back in the app (the bank takes it from staff only; customers saw a button that was always refused, until 2027-01-01); a sleep or fixed wait (the iron rule against flaky tests, 2026-12-13); `mobile` leaving `.dockerignore`; `mobile/android/`, `mobile/.appium/`, an APK or `mobile/UNINSTALL.md` committed; the phone's Python pins moving a version `config/python-requirements.txt` also pins (installing them must never change the Python suite); a phone test or the phone GIF story (`mobile-app` in `scripts/media/record.js`) added to `COMBINED_ORDER` in `make-gifs.py` (his word, 2026-12-14: the phone GIF belongs in `docs/features/mobile-app.md`, not the README's); the phone steps in `remote-test-runner.yml` running for any runner but `appium`/`appium-python`, a `pull_request` or `push` trigger reaching them, or `MOBILE_EMULATOR_ARGS` set anywhere on the PC; and the runner's GitHub stub reading `flow-catalog.json` from disk per file again (`catalogFlows` keeps it parsed until the file changes: re-reading it ~150 times per log froze the runner and failed its tests at random, 2026-12-15). Since 2026-12-15 the app and the bank are two versions: the app's version lives only in `mobile/app.json` (with Android's `versionCode`), `mobile/src/version.ts` reads it, `request()` in `mobile/src/api.ts` sends it as `X-App-Version` on every call, and `bank/appVersion.js` answers an older app `426 APP_TOO_OLD` before any route (status and health excepted), so `mobile/App.tsx` shows "Update required"; the oldest served is `DEFAULT_OLDEST` there, or `BANK_OLDEST_APP_VERSION`, which only `tests/mobile/functional/negative/app-version.spec.ts`'s own second bank sets. Flag: the version written anywhere but `app.json`; the header dropped from `request()`; a request without the header refused (the website and curl send none); `/api/bank/status` or the health checks refused to an old app; `DEFAULT_OLDEST` raised above the app's version (the app goes first; the fourth check in `mobile-app.spec.ts` catches it); `BANK_OLDEST_APP_VERSION` set in `render.yaml`, the cluster, a workflow or the run's own bank in `wdio.conf.ts`. Guarded by `tests/backend/api/api-bank-app-version.spec.ts` and `tests/e2e/infra/mobile-app.spec.ts`. Since 2026-12-25 `scripts/mobile/test.js` turns the emulator's Play Store off for the run (both apps, both languages, GitHub too) and on again in `cleanUp`: its background update of Android's WebView closed the tested app in the middle of a sign-in. Flag: a phone run that leaves the Play Store on, or a `cleanUp` that no longer turns it back on; `bringAppBack` in `framework/mobile/android.ts` that no longer waits for something of the app itself on the screen (`activateApp` and `appInFront` both answer while Android's home screen is still showing).
- The test runner's phone app (since 2026-12-20): `mobile-runner/` is the test runner as a second Android app, "Test Runner" (Expo, React Native), with its own `package.json`, calling the same `/api/*` the runner's page calls (`test-runner/server.js`). Six tabs (Dashboard, Run, History, Reports, Triage, Settings); `src/store.ts` holds what the app knows and asks again every 5 seconds while a run goes. Built by the same script as the bank app (`scripts/mobile/test.js --runner --build`, `npm run mobile:runner:build`); the test tools stay in `mobile/`. Its Appium tests are in `tests/mobile-runner/` (57 since 2027-01-01, by type: `test:mobile:runner:smoke`, `:sanity`, `:functional`; `npm run test:mobile:runner`, on the PC only), with `framework/mobile/wdio.runner.conf.ts`, its helpers, and 12 page objects in `framework/mobile/runner/pom/`: each test starts a runner of its own in stub mode (`runnerServer.ts`) and signs up its own users, because one runner allows 8 sign-ups from one address and then one every 20 seconds. Its gate guards are in `tests/e2e/infra/mobile-app.spec.ts` (the runner page's menu against the app's screens, with `WEB_ONLY` for what stays on the website; every call of the app against the routes in `test-runner/server.js`; ignore files and the one address; its version against the oldest the runner serves), two in `screen-tests.spec.ts` (every screen has one page object, a smoke and a sanity test; no test finds a part by itself, and every id is one the app gives) and the phone rule in `result-block.spec.ts`. Flag: a test of it that shares a runner with another test, inherits a `TR_*` setting from the PC, or reaches GitHub or Render; a call that does not go through `request()` in `src/api.ts` (the guard can't see it); a menu entry put in `WEB_ONLY` without a reason; the app's version written anywhere but `mobile-runner/app.json`, or the `X-App-Version` header dropped from `request()`; in `test-runner/src/app-version.js`, `DEFAULT_OLDEST` raised above the app's version (the app goes first), `/api/health` refused to an old app, or a call without the header refused (the website and curl send none); `TR_OLDEST_APP_VERSION` set anywhere but the phone tests' own runners (`render.yaml` and the cluster included); an app package added to the root `package.json`; an address in the app other than `http://127.0.0.1:4300`, except the live runner's in `src/address.live.ts`, which only `npm run mobile:runner:live` uses (the same in `mobile/`, with `npm run mobile:live`, since 2026-12-20: "Sandbox Bank Live" and "Test Runner Live", second apps with their own Android ids); a test, a helper or a workflow that builds, installs or opens a live app (`mobile:runner:phone` included), or sets `APP_TARGET`; `mobile-runner/.phone-key/` (the phone build's signing key and its password) committed, leaving `.gitignore`, or printed; a text box inside a plain `ScrollView` instead of `KeyboardScroll`, a `Button` or `Field` that no longer reports to it, or the two `src/components/keyboard.tsx` drifting apart (since 2026-12-21 the keyboard never hides a form's button; `mobile-app.spec.ts` checks); `src/catalog.ts` drifting from the runner page's own lists (`SUITE_CATEGORIES`, `AREAS`, `PICK_TYPES`, `PICK_TOPICS`, `GROUP_ICONS` in `test-runner/public/app.js`); a list that scrolls with `removeClippedSubviews` back on (lines vanished and the app crashed), or a `RefreshControl` used without `usePull` in `src/components/ui.tsx`, here or in `mobile/` (Android then takes every scroll back to the top as a pull); `mobile-runner` leaving `.dockerignore`; `mobile-runner/android/` or an APK committed; anything of it on the PR gate beyond quick file-reading guards.
- The test runner's accounts (since 2026-12-20): with `TR_DATABASE_URL` set (Neon, the runner's own database and its own login, on Render only) accounts and sessions are kept in Postgres (`test-runner/src/database.js`, `sessions.js`, the database half of `store.js`), with a copy in memory that every read comes from; without it, the file and memory, as before. `pg` is the runner's one npm package, loaded only with a database. Only invited people can sign up on the live runner (`TR_SIGNUP_MODE: invite`, the user's word). Flag: the address, or any part of it, in a log, an answer or a problem; a session id stored instead of its hash; a password change, a role change or a deletion that does not end the sessions in the same statement; a change written to memory before the database; `/api/health` waiting for the database; a missing database that stops the runner or falls back to the file; a second package; `TR_SIGNUP_MODE` `open` in `render.yaml`; and a test that reaches Neon (they use `framework/helpers/pgliteServer.ts`, a real Postgres inside the test). Guarded by `tests/runner/api/runner-accounts-database.spec.ts`, `tests/e2e/infra/runner-package.spec.ts` and `render-blueprint.spec.ts`.
- Packages held by hand (since 2026-12-25): the `overrides` in `mobile/package.json` (`css-what`, `glob`, `minimatch`, `parse5`, and `css-select` inside `react-native-svg`) and in `mobile-runner/package.json` (`css-select`, `minimatch`) close security findings whose parents still ask for the old versions; `@react-navigation/elements` there moves with the navigation packages. Flag: one of them dropped while `npm audit` in that folder still needs it, and `domutils` forced to 4 in `mobile/` (it breaks `cheerio`, which WebdriverIO uses; the finding stays until `cheerio` takes version 4). TypeScript is 7 in all three `package.json` files, and `require("typescript")` no longer gives the library: scripts take it from `typescript/sync`, `typescript/ast` and `typescript/proto`. Flag a script that goes back to the old form, and `@typescript/typescript6`, which makes `npx tsc` quietly run version 6.
- The QA contract (since 2026-12-18): step 8 of `/docs` (both copies, `.claude/skills/docs/` and `.agents/skills/docs/`) keeps `QA-CONTRACT.md` in the repo root, a private description of the bank that the separate Vibium-Sandbox repository's recall reads from this folder. Flag: `QA-CONTRACT.md` staged, committed or linked from a pushed file; `/QA-CONTRACT.md` leaving `.gitignore` or `QA-CONTRACT.md` leaving `.dockerignore`; `docker-private-files.spec.ts` no longer listing it; the step taught to read, copy into or change the Vibium-Sandbox repository; the step naming a planted fault (its place, switch or answer) or a demo sign-in; the `Version:` / `Date:` lines or the `| Feature ID | Revision |` table changing form (Vibium's code reads them); the fixed IDs TRF-001, PAY-001 and CUR-001 changing meaning; and the two copies drifting apart beyond step 0's Codex paragraph.
- `framework/`: orchestration, recovery, diagnosis, reporting, LLM, and Obsidian agents.
- `tests/e2e/`: deterministic Playwright behavior, selector stability, isolation, and retry/flake risk.
- `.github/workflows/`: least-privilege permissions, safe secret usage, artifact retention, and reliable job ordering.
- `Dockerfile`, `Dockerfile.e2e`, `docker-compose.yml`, and `scripts/docker/`: runtime parity and container safety.
- `terraform/`, `k8s/`, and `kind/`: the Terraform that builds the local kind cluster and the manifests it applies. See Terraform and Kubernetes Review below.
- `terraform-github/`: the repository's own settings on GitHub (the ruleset on `main`, labels, description, topics, merge buttons), state in HCP Terraform, run locally only. See Terraform and Kubernetes Review below.
- `README.md` and `obsidian-vault/AGENT_MEMORY.md`: required updates when workflows, test behavior, agents, or user-facing behavior change.

## Review Rules

- Lead with actionable findings ordered by severity.
- Include the affected file and line whenever possible.
- Avoid broad refactor requests unless they remove a specific risk.
- **Iron rule (the user's, 2026-12-07): no two tests share data, whatever their type, and neither do two copies of one test** (`--repeat-each`, retries, shards). Flag: a test that changes a seeded row (a starter product `sku-0xx`, a demo person); a run key written as a fixed string or taken from `test.info().testId`; a number asserted that another test can change. Each test makes what it changes.
- **Iron rule (the user's, 2026-12-13): nothing that can flake a test.** Flag any new sleep or fixed wait (`waitForTimeout`, a `setTimeout` used to wait, `Start-Sleep`, `time.sleep`), any `networkidle`, and any `force: true` click, in tests, helpers, framework, scripts or workflow steps (a shell `sleep N` loop included); ask for a wait on the real thing (a visible element, a response, a program's ready line, a process event). Guarded by `tests/e2e/infra/no-flaky-waits.spec.ts` (since 2026-12-14), which reads every test, framework, script and workflow file; a wait on an outside service with no event (a retry pause for Docker Hub, GitHub or Neon) goes on its list only with its why, and a PR that adds to that list should say so.
- **Iron rule (the user's, 2027-01-01): page objects, and folders by type** (the section above). Flag, in the tests of both websites and both phone apps: a `getByTestId`, `locator`, `$(...)` or written testID in a new or changed test; a page object made for one test, or a second one for a screen that has one (`framework/pom/`, `framework/mobile/pom/`, `framework/runner/pom/`, `framework/mobile/runner/pom/`); a test of the runner that changes something on the runner it shares with others, or reads Reports or Triage there (they show the 20 latest runs, and other tests start runs); a part of a page object removed or renamed; a test file outside the folder of its type; a new file that mixes positive and negative tests; and a folder under `tests/` that no Playwright config matches (`testMatch` in `playwright.config.ts` takes `tests/e2e` and `tests/backend`), because its tests would quietly never run.
- Do not request changes to the intentional RBAC over-permission demo defect unless the user explicitly changes that scope.
- Do not propose exposing secrets to pull requests from forks.
- Do not suggest giving AI write access to push commits during the first rollout.
- Treat Jenkins as out of scope for the GitHub-first pre-merge and canary phase unless the user explicitly reopens Jenkins work.
- `Security Scan` (`security-scan.yml`, OWASP ZAP) scans only the website (`server.js`, `/`, `/app`) on the runner, never `test-runner/` or a Render URL, and stays a passive baseline scan that is report-only. Flag a change that points it elsewhere, switches to an active scan, or makes findings fail the job without the user's approval. Do not ask to fix existing findings in an unrelated PR.
- Since 2026-10-26 the scan reads 0 High, 0 Medium and 0 Low; only informational items remain. Every response's security headers come from `security-headers.js`. Flag: a response written with `writeHead` that bypasses it; `'unsafe-inline'` or a wildcard entering the `app` policy (the API docs page's `style-src` is the one deliberate exception, for Swagger UI; the `classic` policy went with the original demo pages on 2026-11-20, and a PR that brings a page policy back must not read `public/` at start-up); a new page or dialog added without a run of the browser walk in `react-bank-devices.spec.ts`; and a PR that brings a Medium or Low finding back.

## Terraform and Kubernetes Review

- Provider versions live in two places per folder: the constraints in `versions.tf` and the exact builds in `.terraform.lock.hcl`, in both `terraform/` and `terraform-github/`. Flag a change to one without the other, and a lock file that loses the `windows_amd64` or `linux_amd64` hashes (both folders run on both). Modules under `terraform/modules/` state only a lower bound (`>=`), because Dependabot edits only the root: a second `~>` pin in a module broke its PR #82 (2026-11-06). Flag a `~>` or exact version there, and a `node_image` added back to `kind_cluster.this`, which leaves it unset so the node image follows the provider's kind.
- `terraform-github/` adopts what already exists on GitHub; it never creates or destroys the repository or the ruleset. Flag: removal of `prevent_destroy` from `github_repository.this` or `github_repository_ruleset.main`; a plan, script or doc step that creates, destroys or replaces either; `Pre-Merge Gate` leaving `required_check` or losing its `integration_id`; a `bypass_actors` block; the `ai-reviewed` label leaving `local.labels`; the token anywhere other than the `TF_VAR_github_token` environment variable (never a file, a `tfvars`, an output or a workflow secret); and any workflow that runs `plan` or `apply` for that folder in CI, which is local-only by design. The ruleset also carries a setting the provider cannot see, `require_extra_approval_for_unattributed_changes`, so a PR that changes the ruleset should say it was re-checked with `gh api` after apply.
- Flag any plain `terraform destroy` or `terraform state show module.cluster.kind_cluster.this` in scripts, docs, or workflows. `tehcyx/kind` does not mark the cluster's private key sensitive, so both print it; `npm run k8s:tf:down` exists to avoid that.
- Image pulls in CI: since 2026-10-26 the Kubernetes canary logs in to Docker Hub with the read-only `DOCKERHUB_USERNAME` / `DOCKERHUB_TOKEN` secrets before building, because anonymous pulls from GitHub's shared runners hit `429 Too Many Requests`, and moving to Amazon's public mirror (2026-10-09) only delayed it. Flag: a change that drops the log-in step; a "fix" for a 429 that switches the base image to another anonymous mirror instead of logging in; a new image-building step without the log-in; and the token anywhere other than the repository secrets.
- `kind/kind-config.yaml` and `k8s/*.yaml` stay the only copies. Terraform reads them as written; flag HCL that duplicates them.
- The Insights service in the cluster (since 2026-12-07): `k8s/25-insights-deployment.yaml`, `35-insights-service.yaml`, `45-insights-networkpolicy.yaml`, a second image load, and the Secret `sandbox-insights-secret` (Terraform's `random_password`, or `npm run k8s:deploy`). Flag: its pods wearing `app: agents-playground` (the bank's Service would send visitors to them); its NetworkPolicy admitting anything but the bank's pods on TCP 4175, or gaining egress; the bank losing its egress rule to it; the Secret's value in a file, a `tfvars`, an output or a log (`::add-mask::` stays in `k8s-canary.yml`); its guards in `terraform/tests/guards.tftest.hcl` weakened. A change to `k8s-canary.yml`'s steps changes every merge's cost: run it by hand on the branch and time it first.
- Traefik, the local cluster's front door (since 2026-12-27, in place of ingress-nginx, which its makers retired in March 2026): `traefik/deploy.yaml` is ours and short (Traefik publishes no plain manifest), with its version and digest in `VERSION.md`; `terraform/modules/ingress` and the canary's kind path both apply it. `k8s/50-ingress.yaml` and `argocd/ingress.yaml` ask for the class `traefik`. Flag: the image without its digest, or moved in one of the two files only; `ingressendpoint.hostname` dropped (ArgoCD calls an Ingress healthy only once it has an address); the container as root, with a capability or a writable file system; the dashboard (`--api`) on; a right in its ClusterRole beyond the list in `VERSION.md`; its host port published on anything but 127.0.0.1; the Namespace no longer first in the file; a bot that merges a new version (the updater only reports it). Guarded by `terraform/tests/guards.tftest.hcl`.
- ArgoCD in the local cluster (since 2026-12-26): `argocd/` (upstream's `install.yaml`, untouched, with its version and SHA256 in `VERSION.md`; our namespace, two settings and Ingress laid over it by Kustomize), `gitops/application.yaml` (the bank, from `gitops/bank` on `main`, synced by itself), `gitops/bank/kustomization.yaml` (every manifest in `k8s/`, listed by name, and the one line that names the version: a full commit id **in quotes**, or an id made only of digits is read as a number and ArgoCD refuses the file), `terraform/modules/argocd` and `terraform/modules/gitops`. With ArgoCD, Terraform applies nothing of the bank. The Kubernetes canary has it as a third provisioner, `argocd` (since 2026-12-27, by hand only: 3m47s against 3m): `terraform/` with `argocd_commit`, so that ArgoCD deploys exactly the commit under test, with the images built in that run and a random secret. Flag: `var.argocd` true by default; `kubernetes.provisioner` in `pipeline.config.json` set to `argocd`, or the bots' canary using it, without his yes; the canary's Application differing from `gitops/application.yaml` in more than the commit, its images and the sealed secret; its check that this very commit runs dropped; the private sealing key asked for by any workflow; `install.yaml` edited, formatted, or moved without its SHA256; a Secret written in `k8s/`, `gitops/` or `argocd/`; the first password printed, logged or on a command line; `npm run k8s:tf:full` or `k8s:tf:local` going through ArgoCD (ArgoCD deploys GitHub's `main`, so the check before a push would test the old files); a manifest in `k8s/` that `gitops/bank/kustomization.yaml` does not list; a version there that is not a full commit id, or `scripts/bank-version.js` writing one without checking that both images are saved; `k8s:tf:up` and `k8s:tf:local` changing one live cluster into the other; the fingerprints in `gitops/bank/kustomization.yaml` (`config-checksum`, `secret-checksum`) dropped, out of date, or no longer written by `.githooks/pre-commit` and `npm run k8s:seal` (a changed setting or secret would be Synced and never reach the running pods); the bank made to wait for Insights (it works without it, so a broken Insights would stop the bank); `progressDeadlineSeconds` back at Kubernetes' 10 minutes; Terraform and ArgoCD both applying the bank; `syncPolicy.retry.refresh` dropped (a failed sync would go on trying the commit that failed, and the fix waits behind it); `prune` or `selfHeal` off, or `allowEmpty` there (on since 2026-12-27: Git decides in both directions, and an empty Git must delete nothing); a test in `tests/gitops/` (`npm run k8s:gitops:test`, 7 tests, his PC only) that changes the bank, shares its app with another test, or runs in a workflow; a bot that merges an ArgoCD version (the updater only reports it: no automatic run on GitHub starts ArgoCD). Guarded by `tests/e2e/infra/argocd.spec.ts` and `terraform/tests/guards.tftest.hcl`.
- The second local cluster, staging (since 2026-12-27): `k3d/staging.yaml` (k3s in one Docker container, made by k3d), `gitops/staging/` (an overlay of `gitops/bank/` with a version line of its own), `gitops/staging.yaml`, `scripts/k8s-staging.js` (`npm run k8s:staging:up`, `:test`, `:k9s`, `:down`) and `npm run k8s:promote`. The one ArgoCD, in the first cluster, deploys to both. `gitops/project.yaml` is the ArgoCD project of both applications. Flag: a wildcard, another repository or namespace, a plain `Secret` or an RBAC kind in the project, or an application of the bank outside it; `k3d/argocd-access.yaml` turned into cluster-admin, or its account writing a kind the bank does not have; ArgoCD's token printed, written to a file or on a command line, or its certificate check skipped; a port not on 127.0.0.1; k3s without its digest, or on a Kubernetes line ArgoCD is not tested on; the bank scaled beyond one copy in either cluster (it keeps sessions in memory); staging's line moved together with development's by a script or a bot (the promotion is a person's step); the names mixed up: development and staging are the two clusters on the PC, production is only the live bank on Render; and any workflow that names k3d. Guarded by `tests/e2e/infra/staging-cluster.spec.ts`.
- The secret in Git, sealed (Sealed Secrets, since 2026-12-27): `sealed-secrets/` (upstream's `controller.yaml`, untouched, its version and SHA256 in `VERSION.md`; `cert.pem`, the public half), `gitops/bank/insights-secret.sealed.yaml`, `terraform/modules/sealed-secrets`, `scripts/seal-secret.js` (`npm run k8s:seal`, which fetches kubeseal by version and SHA256 and installs nothing). The private key is only in `gitops/.sealing-key/` on the owner's PC, so a cluster rebuilt from nothing opens the same secret. Flag: that folder leaving `.gitignore`, `gitops` leaving `.dockerignore`, or any private key in a tracked file, a log, a plan, Terraform's state or a workflow; the key passed to Terraform as anything but a path; the secret's value printed, written to a file or on a command line; the controller making keys of its own (`--key-renew-period=0` stays); the waves changed so that the bank starts before its secret (namespace -2, secret -1); `KUBESEAL` in the script on another version than the controller; a bot that merges either. Guarded by `tests/e2e/infra/sealed-secrets.spec.ts`.
- The bank's images on GitHub (since 2026-12-26): `publish-bank-images.yml` runs `scripts/ci/publish-bank-images.sh`, which puts `ghcr.io/asaf-1/sandbox-bank` and `sandbox-insights` in GitHub's image store, named by the full commit. It runs after every merge to `main` (his word, 2026-12-26, after a run by hand timed 51 seconds) and by hand. Flag: a `pull_request` trigger; a run off `main`; a gate, canary or other workflow that waits for it; a `latest` tag, or a published version replaced; a permission beyond `contents: read` and `packages: write`; a bot pull request that writes the version into Git (his word: the version line goes with the next normal push, so the gates run once). Guarded by `tests/e2e/infra/bank-images.spec.ts`.
- `render.yaml` holds three free services since 2026-12-07 (the third is `agents-sandbox-insights`), guarded by `tests/e2e/infra/render-blueprint.spec.ts`. Flag: `DATABASE_URL`, `INSIGHTS_URL` or `INSIGHTS_SECRET` leaving the website, `TR_DATABASE_URL`, `TR_INVITE_CODE` or `TR_USERS` leaving the test runner, and any secret written as a `value` instead of `sync: false`.
- `k8s/tests/` (since 2026-12-03) holds the website-tests Job and its Dockerfile for `npm run k8s:test:jobs` (`scripts/k8s-jobs.js`, local only); nothing else applies it. Guarded by `tests/e2e/infra/k8s-test-jobs.spec.ts`. Flag: Terraform's `fileset` or a `kubectl apply` reaching sub-folders of `k8s/`; the test image losing its `RUN npm run build` (since 2026-12-14: a spec that starts its own bank inside the pod, like `react-bank-insights.spec.ts`, opens its pages, which git does not keep); the Job losing non-root, read-only root, dropped capabilities or `automountServiceAccountToken: false`, or wearing `app: agents-playground`; the test image built from anything but git's own file list; a CI trigger for it.
- Private files never enter an image built on the PC (found 2026-12-03: the site's image carried `test-runner/.env`, a real token, plus `md/` and `obsidian-vault/`). Flag a change that drops `**/.env`, `md`, `obsidian-vault` or `.claude` from `.dockerignore`, `.env` from `test-runner/.dockerignore`, or weakens `tests/e2e/infra/docker-private-files.spec.ts`.
- Tools a workflow downloads (Terraform, kind, TFLint, Trivy, k6 in `remote-test-runner.yml` since 2026-11-20, and the ZAP image by digest) stay pinned to an exact version and checked against a SHA256. Flag an unpinned download, a `latest` URL, a download added without a SHA256 check, and a version bump that leaves the old SHA256 (for example `KIND_VERSION` without `KIND_SHA256`).
- `scripts/infra-versions.js` (since 2026-11-06) keeps those pins current: on the user's PC (`npm run infra:update` or `/update-infra`), and since 2026-11-16, at the user's word, weekly on GitHub (`.github/workflows/infra-updates.yml`, Tuesday 06:37 UTC; off the hour since 2026-11-17, because GitHub delays scheduled runs most at the start of the hour), which opens a `bot/infra-updates-<date>` PR labelled `infra-update` with the `INFRA_UPDATE_TOKEN` secret (a fine-grained token for this repo only; a PR opened with `GITHUB_TOKEN` starts no checks). The CI run holds Prettier (`INFRA_HOLD`), because a Prettier move re-formats the repo. Guarded by `tests/e2e/infra/infra-updates.spec.ts`. Flag: the updater taught to edit `pr-validation.yml`, `@axe-core/playwright`, npm majors or GitHub Actions versions, or (report-only since 2026-12-09) the Jaeger image in `docker-compose.yml` or `config/python-requirements.txt`, or either file added to the auto-merge's `TOOLS_FILES`; a version read from anywhere but the tool's own source; the 7-day wait shortened; the alignment test in `tests/e2e/infra/` weakened or skipped; the workflow given a `pull_request`/`push` trigger, more than `contents: read`, the bot token used beyond its token check and PR step, or stored by the checkout (`persist-credentials` must stay `false`), a push to anything but its own branch, a `--force` push, or `git add` beyond `-u`; and the token anywhere but that secret.
- The bots' PRs carry themselves through (since 2026-11-16): `.github/workflows/dependabot-auto-merge.yml` (daily, 07:43 UTC) takes only Dependabot's PRs whose files are all under `terraform/` and `terraform-github/`, and the tools bot's PRs (the owner's name, a `bot/infra-updates-*` branch, the `infra-update` label, only the updater's own files, never `pr-validation.yml` or itself). It requires Pre-Merge Gate plus each check the files start (Terraform Validate, Infra Scan, Security Scan), runs the Kubernetes canary on the bot's branch when a change reaches the cluster (this replaced the local `npm run k8s:tf:full` for major provider bumps), merges the checked commit, and starts the post-merge runs itself. Every other PR, and the regular auto-merge `/push` arms, are untouched. Guarded by `tests/e2e/infra/dependabot-auto-merge.spec.ts`. Flag: a `pull_request`, `pull_request_target`, `push` or `workflow_run` trigger on it; acting on any other PR or file; a permission beyond `contents`, `pull-requests` and `actions` write and `checks` read; any `secrets.` or `actions/checkout`; a merge without the gates, the cluster canary or `--match-head-commit`; and a guard spec weakened or skipped. The bots' labels (`dependencies`, `terraform`, `infra-update`) are in `terraform-github/main.tf`.
- `/recall` pulls (since 2026-11-16, the user's standing permission): `scripts/local-sync.js` fetches GitHub and fast-forwards `main` only when the repo is on `main` with nothing uncommitted or untracked, then installs only what the pull changed (`npm ci` skipped while a local server runs). It never adds, commits, pushes, stashes, resets or switches branch, and never installs a program for the whole PC; guarded by `tests/e2e/infra/local-sync.spec.ts`. Flag any of those added to it.
- `Infra Scan` (Trivy) is report-only. Do not ask to fix existing findings in an unrelated PR, but flag a change that adds a new HIGH or CRITICAL finding.
- If Terraform starts managing a Render service, flag: an env-var list that is not complete (the Render provider replaces the whole list on update and deletes what is missing), secret values in outputs, a missing `skip_deploy_after_service_update`, and any `region` change (it destroys and recreates the service).

## Pre-Merge Expectations

Before merge, expect:

- The change is on a feature branch and reaches `main` through a PR.
- GitHub `PR Validation / Pre-Merge Gate` passes after formatting and full Playwright regression; Docker also runs when enabled in `pipeline.config.json`.
- Codex or Claude reviews the current PR head.
- Actionable AI findings are resolved or explicitly accepted by human judgment.
- `AI Review Gate / Current Head Review` passes for the exact head SHA before merge.

When asked to review a PR, inspect:

- Changed files only, plus nearby code needed to understand behavior.
- Whether Playwright changes preserve deterministic state and `data-testid` hooks.
- Whether workflow changes keep permissions minimal.
- Whether docs and Obsidian memory were updated when required by `AGENTS.md`.

## Post-Merge Canary Expectations

The post-merge canary should:

- Trigger only for a PR that was merged into `main` or a deliberate manual dispatch.
- Read `postMerge.dockerEnabled` from `pipeline.config.json`.
- Run the app directly on the GitHub runner when Docker is disabled, after building the bank's pages (`npm run build`; a fresh checkout has none, so every `/app` page would answer "Not found").
- Build and run the app container when Docker is enabled.
- Probe the bank's ready check, `GET /api/bank/health/ready`.
- Run the bank canary, `npm run test:canary` (home, sign-up, one transfer, the practice list, and the bank's answers against `bank/openapi.json`).
- Upload `.artifacts/`.

Flag any canary change that grows into full regression scope. Full regression belongs on the pull request (`pr-validation.yml`) and in `daily-regression.yml`; canary should stay fast and focused. `main-validation.yml` ran it once more after every merge until 2026-12-27; it is turned off there, not removed (his word: the same suite has just passed on the same code), and starts by hand. Flag its `push` trigger, or `main-validation.yml` in the bots' auto-merge, coming back without his word.

## Dynamic Claude Handoff

For PRs, keep Claude output in GitHub instead of chat. After Claude reviews a PR, pull the review into Obsidian with:

```powershell
npm.cmd run review:claude:pull -- --pr <number>
```

The generated handoff note lives under `obsidian-vault/Inbox/Agents/` and should be used as the source for follow-up fixes.

## Process Runbook

Use `docs/ai-infrastructure-runbook.md` as the cold-start inventory for agents and operators.
Use `docs/pre-merge-review-and-canary.md` for the detailed pre-push, exact-head AI review, merge, and post-merge canary procedure.
