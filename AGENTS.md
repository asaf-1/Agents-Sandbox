# Repository Workflow

## Obsidian Task Flow

- The project vault lives in `obsidian-vault`.
- When the user points to a task note under `obsidian-vault/Tasks`, treat that note as the source of truth for scope, acceptance criteria, and validation.
- Prefer updating the task note `Result` section before finishing substantial implementation work.

## Validation Rules

- If changes touch `public/`, `server.js`, `bank/`, `services/`, `framework/`, or `tests/`, run relevant Playwright coverage before finishing.
- If changes touch the test runner's phone app (`mobile-runner/`), or a `test-runner/` address or menu entry it uses, run `npx tsc --noEmit -p .` inside it and its Appium tests, `npm run test:mobile:runner` (38, about 15 minutes; one file with `-- --spec tests/mobile-runner/<file>.spec.ts`). Each test starts a runner of its own in stub mode (`TR_GITHUB_STUB=1`), never the live one. The gate's quick checks for it are in `tests/e2e/infra/mobile-app.spec.ts`: a new entry in the runner page's menu gets a screen in the app or goes into `WEB_ONLY` there. A new release of this app raises `expo.version` and `expo.android.versionCode` in `mobile-runner/app.json` first; only after that may `DEFAULT_OLDEST` in `test-runner/src/app-version.js` follow (the runner refuses an older app with 426, and the app shows "Update required"). Both apps share `scripts/mobile/test.js` and the helpers in `framework/mobile/`, so a change to those is also proven with the bank app's tests (while fixing, only the one test the change is about; everything once, at the end).
- If changes touch the phone app (`mobile/`, `framework/mobile/`, `tests/mobile/`, `scripts/mobile/`, `framework/python/mobile_fixtures.py`), also run `npm run test:mobile` and `npm run test:mobile:py` (they need Java 17 and Android Studio's emulator on the PC; they build the app when its files changed). One at a time: a Playwright run frees port 4173 first, so it stops a local site started for looking. A change to the phone steps of `remote-test-runner.yml` is proven by a run started by hand on the branch (the test runner's Mobile heading, about 20 minutes), never by a `pull_request` trigger. A new app release raises `expo.version` and `expo.android.versionCode` in `mobile/app.json` first; only after that may `DEFAULT_OLDEST` in `bank/appVersion.js` follow (the bank refuses an older app with 426 and the app shows "Update required"; `tests/e2e/infra/mobile-app.spec.ts` fails if the bank would refuse the app in the repo).
- If changes touch how the test runner keeps accounts (`test-runner/src/database.js`, `sessions.js`, `store.js`, `auth.js`), run `npm run test:runner` (93; `runner-accounts-database.spec.ts` runs real runners on a real Postgres inside the test). Never point a test at Neon, and never run `ALTER ROLE` on the runner's login in Neon without giving Render the new address at once: the live runner would lose its accounts until then.
- The live versions of both phone apps (`npm run mobile:live`, `npm run mobile:runner:live`, and `npm run mobile:runner:phone` for a real phone) are for a person only: their users are real. No test, helper or workflow builds, installs or opens one (`mobile-app.spec.ts` checks).
- If changes touch a phone screen with text boxes, run `keyboard.spec.ts` of that app (`npm run test:mobile -- --spec tests/mobile/keyboard.spec.ts`, or the same under `test:mobile:runner`): it taps every box of every form and checks the box and its button stay above the keyboard. Never commit `mobile-runner/.phone-key/`: it holds the phone app's signing key.
- Prefer the smallest relevant command first, then expand if needed.
- Report the exact validation command you ran and whether it passed.
- Before a push from a local clone, require the tracked pre-push gate to pass: full `npm run test:e2e`, plus the Docker build only when `pipeline.config.json -> preMerge.dockerEnabled` is `true`.
- For code intended for merge, require `PR Validation / Pre-Merge Gate` and `AI Review Gate / Current Head Review` to pass on the current PR head.
- The merge rule is: local validation passed, both PR checks are green, actionable review findings are resolved or accepted by human judgment, and the user approved the merge.
- After merge, verify `Post-Merge Canary` for the merged revision. Docker is controlled independently by `pipeline.config.json -> postMerge.dockerEnabled`.
- `daily-regression.yml` remains an additional regression signal; it is not a pre-merge gate. `main-validation.yml` is turned off after a merge since 2026-12-27 (the same suite has just passed on the pull request) and starts by hand only.
- Jenkins remains present for historical/local use but is out of scope for the current GitHub-first merge and canary flow unless the user explicitly reopens it.
- For broader infrastructure or company-scale work, also follow `obsidian-vault/05 Enterprise Infrastructure Rules.md`.
- For multi-platform or multi-product work, also follow `obsidian-vault/05 Enterprise Infrastructure Rules.md` and keep scope explicit in the task note.

## Editing Rules

- Keep the demo local-only.
- Preserve existing `data-testid` hooks unless the task explicitly changes them.
- **Iron rule: no two tests share data, whatever their type** (UI, API, GraphQL, Python, k6, scenario, cluster Job), and neither do two copies of one test (`--repeat-each`, retries, shards). Each test makes what it changes: its own customer (`uniqueEmail`), its own run key (`uniqueRunKey`, never a fixed string or `test.info().testId`), its own product. Seeded data (the starter products, the demo people) is read-only.
- **Iron rule: nothing that can flake a test (2026-12-13).** No sleep or fixed wait (`waitForTimeout`, `setTimeout` used to wait, `Start-Sleep`, `time.sleep`, a shell `sleep N`), no `networkidle`, no `force: true` click, in tests, helpers, framework, scripts or workflow steps. Wait for the real thing instead: a visible element, a response, a program's ready line (`framework/helpers/processReady.ts`, `scripts/ready-line.js`), a page's data (`framework/helpers/pageLoaded.ts`), a process event. `tests/e2e/infra/no-flaky-waits.spec.ts` enforces it; the few outside waits it allows are listed there, each with why.
- **Iron rule: page objects, and folders by type (2027-01-01).** One page object per screen, shared by every test that uses it: `framework/pom/<section>/<Screen>Page.ts`, parts that are on many screens in `framework/pom/shell/`. Never one per test, and never a second one for a screen that has one; look first. A test never finds an element by itself (no `getByTestId` or `locator`): what is missing is added to the page object, and nothing there is removed or renamed without the user's word. The file goes in the folder of its type: `tests/backend/api`, `tests/e2e/smoke`, `tests/e2e/sanity`, `tests/e2e/functional/positive`, `tests/e2e/functional/negative`, `tests/e2e/non-functional` (`infra` is for the repo's own checks, `scenarios` for the AI agents' tests), and a new file holds one type only. Every screen has a smoke test (it renders, every part in its place, no error; nothing is pressed) and a sanity test (its buttons, drop-downs, dialogs and links are pressed and work); a refusal goes in `negative` (`tests/e2e/infra/screen-tests.spec.ts` checks it). An API call goes through `framework/api` (`new BankApi(request).cards.createCard(...)`, the names of `bank/openapi.json`), never a bank address written in a test, and a function two tests need stands once, in `framework/helpers`. Done for the bank website; the phone apps and the test runner only when the user says so.
- Keep the Obsidian vault content aligned with the current codebase when adding or changing product flows.
- For multi-platform or multi-product work, keep scope explicit in the task note and do not assume settings from one platform apply to another.
- Keep the project Obsidian vault project-specific only. Personal Codex usage notes and personal workflow guides should stay outside the vault.

## Documentation Rules

- When a change adds, removes, or renames a feature, page, agent, test category, skill, or workflow, update **both** `README.md` (root) and `obsidian-vault/AGENT_MEMORY.md` in the same change set. Memory-only updates are not enough — `README.md` is the public-facing entry point and must stay accurate.
- Bump the test count in `README.md` whenever the spec count changes (search for the current number, update both occurrences).
- A change is not "done" until README, memory, and the relevant vault note (`Tasks/`, `Reports/`, or `Snapshots/`) all reflect the new state.

## Session Continuity Rules

- Before stopping a long session, on token-cap risk, or before any cross-agent handoff, write a session snapshot via the `/snapshot <title>` skill. Snapshots live in `obsidian-vault/Snapshots/` and exist so the next agent can resume cold without the chat thread.
- `/docs` saves the session: it rewrites `obsidian-vault/STATUS.md` (the single "where we are now" file) and archives a dated copy in `Snapshots/`. Since 2026-12-18 it also keeps `QA-CONTRACT.md` in the repo root: a private, git- and Docker-ignored description of the bank for the separate Vibium-Sandbox repository, whose recall reads it; it names no planted fault and is never committed. `/recall` reads `STATUS.md` at the start of a session, checks it against live git and GitHub state, and reports under six titles (LAST SESSION, NOW, NEXT, LEFT, BOT, GITHUB, since 2026-12-19). `/docs` saves the first four and carries every open item of NEXT and LEFT forward; BOT and GITHUB are read live. Prefer `/docs` over a bare `/snapshot`, because only `/docs` keeps `STATUS.md` current.
- A snapshot is not a replacement for `AGENT_MEMORY.md` updates — it is the point-in-time session-state layer on top of long-term project memory. See `obsidian-vault/Snapshots/README.md` for the layering.

## Automation Rules

- Automation runs must stay inside this repository only.
- A version check ("check version", "what needs update") covers only the repo's pins (`npm run infra:report`) and the PC's work tools, each by its own winget id (`winget list --id <id> --exact`): `Hashicorp.Terraform`, `Kubernetes.kind`, `GrafanaLabs.k6`, `Python.Python.3.12`, `GitHub.cli`, `Git.Git`, `OpenJS.NodeJS.LTS`, `Derailed.k9s`, `k3d.k3d` (since 2026-12-27), `argoproj.argocd` (since 2026-12-26, kept on the version in `argocd/VERSION.md`), and for the phone app (since 2026-12-13) `Microsoft.OpenJDK.17` and `Google.AndroidStudio`, and (since 2026-12-18) the phone app's own packages in `mobile/package.json`, with the test runner app's in `mobile-runner/package.json` since 2026-12-20 (step 9 of the update-infra skill). Never a bare `winget upgrade` or `winget list`, and never games, launchers, other apps, Windows, .NET runtimes, drivers or WSL.
- ArgoCD (since 2026-12-26) deploys the bank from GitHub's `main` to two clusters on the user's PC: development (kind, `npm run k8s:tf:up`) and staging (k3s, `npm run k8s:staging:up`). Production is only the live bank on Render, and ArgoCD never touches it. Change those clusters through Git, not by hand: a change made by hand is put back. What it may deploy is in `gitops/project.yaml`; `CLAUDE.md` has the review rules.
- Do not inspect, modify, validate, or report on any other repository or folder unless the user explicitly asks for it.
- Treat the scheduled daily automation as the daily regression run for this repository.
- For the daily regression run, default to reading the key Markdown context files, running the full project test suite, and writing a report.
- For the daily regression run, do not modify product code unless a task note explicitly requests a code change.
- The default full-suite validation command for this repo is `npm run test:e2e`.
- Write daily automation reports under `obsidian-vault/Reports/`.
