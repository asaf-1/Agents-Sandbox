---
name: docs
description: Save where this session got to, so the next session can pick it up cold. Rewrites obsidian-vault/STATUS.md (the single "latest status" file that /recall reads), archives a dated copy in obsidian-vault/Snapshots/, and keeps the private QA-CONTRACT.md that the separate Vibium-Sandbox repository reads. Use when the user says "docs", "save status", "write it down", "we're stopping", or before a long pause, a risky operation, or a Claude/Codex handoff.
allowed-tools: Read Write Edit Bash Glob Grep
---

Save the session status. User passed: $ARGUMENTS (optional title or focus).

All paths are relative to the repository root. Do not hard-code an absolute path.

**Only here, and only when the user runs `/docs`.** `obsidian-vault/STATUS.md`,
`obsidian-vault/Snapshots/` and the agent's private memory are written only
during a `/docs` run the user started. Never update them during other work,
whatever the reason: a lasting preference or a changed fact waits for the next
`/docs`. The user set this rule on 2026-10-05.

**HARD RULE: a `/docs` run documents everything the session did, all of it,
in this one run.** Asaf, 2026-12-04: "I want when u use docs skill idiot u
docs everything we did u dont do that mnistake again", "when u doc u doc alll
not waiting to part this or part that", "i wont accept this shit of
outdating and multiple pushes anymore". That day a repository rename was
planned as "step 6, the name in the docs, after the push": `/docs` ran twice
and still left Obsidian, the README's links, `CLAUDE.md` and the docs on the
old name, so the push had to be stopped and a second round of edits made.

- **Every doc, every run:** the README, `docs/`, every Obsidian note (`00
Home.md`, the project notes, `AGENT_MEMORY.md`), `CLAUDE.md`, `AGENTS.md`,
  the skills, `package.json`'s description, GitHub's About box
  (`terraform-github/main.tf`), the private plans and glossary, and the
  private `QA-CONTRACT.md` for Vibium-Sandbox (step 8). A
  runbook in `md/runbooks/` is the one exception (written once, never edited):
  name what it still says, so he can decide.
- **No part is left for later.** Never "after the push", "step 6", "next
  `/docs`" or "a cosmetic pass". If the session changed a name, a path, a
  count or a fact, every place that states it is fixed now; a sweep with
  `git grep` (and `md/`) proves nothing is left.
- **One push carries it all.** The docs are finished before the push, so one
  push and one PR hold the work and its docs together. Two pushes where one
  would do is the mistake this rule exists to stop.
- **Editor errors get fixed, not explained.** If VS Code's Problems panel
  shows type-check errors (for example a folder missing from
  `tsconfig.json`), fix the cause in the same run and prove it with
  `npx tsc --noEmit` and the Problems panel at 0.

## 0. Stop every process this session started, before writing anything

The user's rule, 2026-11-17: "every docs skill activate you clear all process
u created this session before u even write anything", and "make sure u only
touch what u made". Windows does not stop a program's children when it
closes, so a watcher or a server left running outlives the session: a
`tail -f | grep` watcher from 2026-11-16 later made the Git installer refuse
to update.

Two steps, kept as simple as possible (the user, 2026-11-17: "u do dynamic
check to see what process u activate this session then u clear only those"):

1. **Check:** `node scripts/clear-leftovers.js --dry-run`. It finds, by itself,
   every process this session started (everything below this session's
   `claude.exe`, except Claude Code's own helpers), plus old leftovers of mine
   from earlier sessions that carry Claude's temp folder in their command line
   (like the 2026-11-16 `tail`), and lists them; it stops nothing.
2. **Clear only those:** `node scripts/clear-leftovers.js`. It stops what the
   check listed and says what it stopped. It touches nothing else: not VS
   Code or its terminals, not Codex, not the user's own programs.

An agent that is not Claude Code (Codex) has no `claude.exe` above it, so the
script finds nothing of its session: stop your own processes by hand. If this
session also built the local cluster, take it down too
(`npm run k8s:tf:down`). Put what was stopped (or "nothing was running") in
the report, then go on to step 1.

## 1. Gather the facts (parallel)

- `git rev-parse --abbrev-ref HEAD`
- `git log -5 --oneline`
- `git status --short`
- `git log --oneline origin/main..HEAD` (local commits not on main yet)
- `gh pr list --state open --json number,title,headRefName` (skip quietly if `gh` fails)
- Read the current `obsidian-vault/STATUS.md` if it exists: carry forward anything
  still true, drop what this session finished.

The session itself is the main source: what was asked, what was built, what was
decided and why, and what the user still has to decide. Git only confirms it.

## 2. Rewrite `obsidian-vault/STATUS.md`

Overwrite the whole file. It always describes **now**, never history. Use exactly
these sections:

```markdown
---
type: status
updated: <YYYY-MM-DD HH:MM local>
agent: Claude | Codex
---

# Status

**Updated:** <date time> · **Branch:** `<branch>` · **Last commit:** `<sha> <subject>`

## LAST SESSION

- <what was done, one line each>
- <exactly where it stopped: the screen, the file, the step>

## NOW

The plan in progress, how many of its parts are done, what is built in the
current part, what to continue with first and what comes after it. Or "Nothing
in progress", and what it waits for. Never the push.

## NEXT

1. <plan> — `md/plans/<file>.md`

## LEFT

- <each skipped or postponed item, with its date or what it waits for>

## Details

### Decisions (and why)

- <decision> — <why>. Only ones not already recorded in code or AGENT_MEMORY.md.

### Watch out

- Traps the next session could fall into: things that look wrong but are
  deliberate, gotchas found, rules the user set this session.

### Parked

- Plans the user put aside. Kept here, not read out by `/recall`.
```

`/recall` reads out the first four; it adds BOT and GITHUB itself, live, so they
are not saved here.

Quality bar (Asaf, 2026-12-19: "the only thing that need change is content every
time is the last session and now, next always stay unless we starting it", "the
also is dynamic based on item we skipps or other minor things left out for
later"; he renamed that one LEFT):

- **LAST SESSION and NOW are written new every time.** NOW is something a person
  can start without reading the chat: "the Start button on the Run screen",
  never "continue the work". In the middle of a plan it names the part, what is
  built and what is missing.
- **The push is never written in the file** (Asaf, 2026-12-19: "i hate this
  delay"). A `/docs` runs right before a push, so "waiting for the push" is
  wrong minutes later. Write the file as it is true after the push, with no
  "not pushed yet" and no push steps. What is not pushed, `/recall` sees live
  and says under GITHUB.
- **NEXT is copied as it was,** in the same order, each plan with its md file. A
  plan leaves it only when it starts (it moves to NOW) or on the user's word.
- **LEFT grows and shrinks by itself.** A skipped update or a small thing left
  for later goes in; it comes out only when it is done and checked, or on the
  user's word, even when this `/docs` runs in the middle of another plan.
- **After writing, compare with the old file:** every open item of NEXT, LEFT and
  Parked is still there.
- Write in plain English, briefly. Link files as repo-relative paths.
- Never record secrets, tokens, or passwords.
- Never describe the app's deliberate bugs as things to fix.

## 3. Archive a dated copy

Write the same content to `obsidian-vault/Snapshots/YYYY-MM-DD-HHMM-<slug>.md`
(slug from $ARGUMENTS or the goal, lower-case, hyphenated), with the frontmatter
`type: snapshot`.

Snapshots and `STATUS.md` are private. They are gitignored, stay on the machine
that wrote them, and must not be linked from tracked notes such as
`obsidian-vault/00 Home.md`.

## 4. README and feature pages, when needed

The user's rule, 2026-11-13: "the skill should in side /docs to update readme
when nessery". If the session changed something a visitor to the repository
sees or counts, update it here, in the same run:

**The README changes only here** (Asaf, 2026-11-19: "yes readme on when
docs"). A build, a fix or a plan part never edits `README.md`, even for its
own new feature or command; it leaves the README for this step, and this
step adds what the session built.

**So do every other doc** (the same day: "obsidian home and all the other
docs they only get update during docs u never write them after u finish a
task, some time i do few task then push"): `docs/`, the Obsidian notes
(`00 Home.md` and the rest), `CLAUDE.md`, `AGENTS.md`, the private runbooks
and glossary. A task changes code, tests and scripts only; this run brings
every doc up to what all the tasks since the last `/docs` built, in one go.

**And only for a major thing** (the same day: "it doesnt need to update read
me all the time ... only when is major thing; for test fix he dont need to
add anything"): a new feature, a new command, or something a visitor used
that is gone. A fix, a test fix, a refactor or a docs change leaves the
README alone, its counts included. When a major thing does change it, its
counts are refreshed in the same edit. The check of every README-linked doc
below still runs on every run.

- **`README.md`:** the counts (the test badge and `npm test` line, faults,
  flows), each new command in the Commands table, and each new big feature as
  one line in "What's in it" plus a short section that links to its page. The
  README is the front page and stays short: the detail goes in
  `docs/features/`.
- **`docs/features/<feature>.md`:** the feature as a visitor wants it (what it
  does, how to try it, what it never does), new or updated. Add a new page to
  the README's Documentation table.
- **Nothing a visitor sees changed** (notes, refactors, private `md/` work):
  skip the updates above, and say "README: no change needed" in the report.
  The check below still runs.
- Never link private files (`md/`, `STATUS.md`, `Snapshots/`, the glossary)
  from these.

**Every run: check every doc the README links to** (Asaf, 2026-11-19: "make
sure after this that docs go oover all the other docs in read me like the
test runner and check all is in par with new changes", then "i told u /docs
should cehck readmelinks ofc"). That day the test runner's page still said
"144 flows / 459 tests" and "25 of 25", which nobody had touched.

- List the README's links: `grep -o -E "\]\((docs/[^)#]+|[A-Za-z_./-]+\.md)" README.md`.
- In each one, and in the README itself, look for the session's moved or
  renamed paths and for counts (tests, flows, faults, notes, the runner's
  tests, eval scores, Node version). Take each number from its live source
  (`npm run flows:check`, the run's own output, the workflows), never from
  memory, and fix what is stale.
- A dated record of a past run stays as history. Skip `CHANGELOG.md`
  (history) and `docs/test-cases.md` (run `npm run docs:tests` instead).
- In the report: what was fixed, what was already right, what was not
  checked.

## 5. Long-term memory

If the session changed something durable about the project (a new workflow, a
new skill, a policy flag flipped, a feature shipped), update the `Current State`
section of `obsidian-vault/AGENT_MEMORY.md` with one dated bullet. Session
progress alone does not belong there; STATUS.md holds it.

## 6. Keep agent memory in step with Obsidian

Obsidian is the shared memory every agent reads; an agent's private memory
(Claude's auto-memory, if present) holds how this user likes to work. Keep them
consistent:

- **Save every piece of feedback the user gave this session**, the whole
  session and not only its last messages. The user's rule, 2026-10-26: "every
  doc please also document every feedback u got from me this session so u wont
  forget". Each correction, rule ("always", "never", "from now on") or
  approach the user confirmed goes into a `feedback` memory file with the
  user's words, **Why:** and **How to apply:**. Update the file that already
  covers it, or write a new one and add its line to the memory index
  (`MEMORY.md`). List each under **Watch out** in STATUS.md too.
- If a saved agent memory contradicts what Obsidian now says, fix the stale one.
- Agents without a private memory (Codex) skip this step; STATUS.md and
  AGENT_MEMORY.md carry everything they need.

## 7. Sweep for stale paths

The user's rule, 2026-10-26: files get moved and renamed (that day `md/` was
split into `plans/`, `runbooks/`, `guides/` and `miscellaneous/`), and the
pointers to the old place go stale without anyone noticing. Before reporting:

- List every path this session moved, renamed or deleted: `git status`, plus
  any moves inside the gitignored `md/`.
- Search for the old paths in tracked files, `md/`, the private glossary,
  `obsidian-vault/` and the agent's memory, and point them at the new place.
  `obsidian-vault/Snapshots/` is history: leave it alone.
- A pointer that tells the reader to open a file that no longer exists anywhere
  is removed. A session-log line that only records past work stays as history.
- In moved files, check relative Markdown links (`](../…)`) still resolve.
- Run Prettier on what changed.

## 8. Keep `QA-CONTRACT.md` for Vibium-Sandbox

Asaf, 2026-12-18 (Part 5 of the private `md/plans/vibium-sync-plan.md`): "its
a simple doc skil edit to align the 2 repo when we docs and
recall". Every `/docs` keeps one private file, `QA-CONTRACT.md` in the
repository root, that describes the bank and how it is meant to behave, for an
independent AI QA agent in the separate Vibium-Sandbox repository. That agent
has no conversation history and never sees this repository's code: it must
understand the features, business rules and testing needs from this file
alone, in plain English. Vibium's own recall reads it from this folder; nothing
here reads, copies into or changes Vibium. The contract describes; it is never
a list of instructions for the reading agent.

**When, every run:**

1. Review the application's current functionality.
2. Review what changed since the contract's last update (this session, and
   anything merged since).
3. Find new, modified and removed features.
4. Find changes that could affect existing automated tests.
5. No file yet: create it, documenting the **whole** application, not only the
   latest changes. This first run is long: say so first, with a time guess.
6. Update the sections that changed, keeping what is still accurate.
7. Nothing relevant changed: leave the file as it is, with no new version.

**Where, and kept private:**

- `QA-CONTRACT.md` in the repository root. `.gitignore` (`/QA-CONTRACT.md`)
  keeps it out of git and `.dockerignore` out of every image built here;
  `tests/e2e/infra/docker-private-files.spec.ts` guards the second.
- Never stage, commit or push it, and never copy it into another repository.
  Never read, open or change the Vibium-Sandbox repository.
- No credentials, tokens, passwords, demo-account sign-ins or personal data,
  and no real customer information: synthetic data and placeholders only.
  Name a configuration variable where needed, never its value.

**Which bank, first:** Vibium tests the live bank on Render
(https://agents-playground-app.onrender.com/app), so the contract describes it
first, then the local bank (how to start it, its address).

**Planted bugs stay hidden.** The bank carries deliberate faults for practice.
The contract says so, says they are off by default and off for visitors on the
live site, and names none of them: not where they are, not what switches them
on, not their answers. A planted or observed fault is never written as
expected behaviour. Defect information stays in its own section ("Known issues
and unresolved requirements"), apart from the requirements, so the QA agent
can leave it out of blind testing.

**Feature IDs are stable.** Every feature gets an ID of 2 to 8 capital
letters, a dash and 3 to 6 digits (`AUTH-001`). Three are fixed, because Vibium
already uses them: `TRF-001` transfers, `PAY-001` scheduled payments, `CUR-001`
money formatting. An ID changes only when its feature is replaced, and a
removed feature's ID is never reused.

**The structure, in this order.** The `Version:` and `Date:` lines and the
table's head are read by Vibium's code, so their form is exact: each line alone,
the date only (`YYYY-MM-DD`); the table's first two columns `Feature ID` and
`Revision`, its separator row right under the head, one row per feature, and
the table ends at the first line that does not start with `|`. There is no
size limit: every feature gets the write-up it needs.

```markdown
# QA Contract

Version: 1.0.0
Date: 2026-12-18

## Document information

## Application overview

## Environment and prerequisites

## Feature inventory

| Feature ID | Revision | Module | Feature | Status | Last changed |
| ---------- | -------- | ------ | ------- | ------ | ------------ |
| TRF-001    | 1        | Money  | ...     | Active | 2026-12-18   |

## Feature specifications

### TRF-001 — <feature name>

#### Purpose

(… the 15 headings below, for every feature …)

## Application-wide business invariants

## Testing and simulation capabilities

## Known issues and unresolved requirements

## Change history

## QA synchronization summary
```

What each part holds:

- **Document information:** the application's name, its version if it has
  one, the last update's date and time, the branch, the commit, the contract
  version, and a summary of the latest changes.
- **Application overview:** purpose, main functionality, user roles, modules,
  navigation, environments (the live bank first), sign-in, session behaviour,
  and the business rules that hold everywhere.
- **Environment and prerequisites:** how the local bank starts, the services
  it needs, the live and local addresses, what a test environment needs, the
  test data there is, how to make a synthetic customer (sign up a new one),
  how test data is reset or cleaned up, and the known limits (test-only
  helpers are off on the live site). The bank's own rule for tests: each test
  makes the data it changes, and the starter data is read only.
- **Feature inventory:** the table above. `Revision` is a whole number, 1 when
  the feature is first written, up by 1 each time its expected behaviour
  changes. `Status` is `Active` or `Removed`; a removed feature stays in the
  table, marked `Removed`.
- **Feature specifications,** one section per feature, `### <ID> — <name>`,
  with these headings:
  - **Purpose:** what it does and why it exists.
  - **User roles and permissions:** who reaches it, and what each may do.
  - **Preconditions:** the state, dependencies, account conditions and data
    it needs.
  - **Navigation:** how a user gets there: pages, routes, visible labels and
    controls.
  - **User workflows:** each workflow step by step, the main one and the
    alternatives.
  - **Business rules:** every confirmed rule, calculation, restriction and
    relationship between fields or records.
  - **Expected behavior:** what happens after every significant action,
    including changes to other modules.
  - **Input validation:** required and optional fields, types, minimum and
    maximum, allowed characters, formats, boundaries, and what invalid input
    gets.
  - **Error handling:** the messages, the failure conditions, recovery, what
    must be prevented, and whether a failure keeps existing data.
  - **Data persistence:** after a refresh, moving between pages, signing out
    and in, a session expiring, and a repeated submission; only what applies
    and is confirmed.
  - **Cross-feature dependencies:** what it changes elsewhere (balances,
    transactions, notifications, reports).
  - **Test data:** synthetic valid and invalid examples; for a calculation or
    a state change, the starting state, the action and the expected end state.
  - **Acceptance criteria:** clear, independently checkable, in Given / When /
    Then where it fits. For example: Given Checking holds $500 and Savings
    $100, When the customer moves $25 from Checking to Savings, Then Checking
    holds $475, And Savings holds $125, And together they still hold $600.
    Only the bank's real requirements.
  - **Known limitations:** deliberate limits, what is not supported, what is
    unfinished, what needs clarification.
  - **Suggested QA coverage:** positive, negative, boundary, data integrity,
    state changes, persistence, permissions, double submission, regression
    risks, visual behaviour and exploratory ideas, marked as suggestions,
    never as requirements.
- **Application-wide business invariants:** rules that hold across
  workflows, only where they are the bank's real requirements (for example:
  a fee-free transfer neither creates nor loses money; a failed operation
  leaves balances as they were; transactions agree with balances; a user
  without the right never reaches a restricted function).
- **Testing and simulation capabilities:** what the bank offers for testing
  (practice pages, sandbox functions, synthetic data, resets, supported test
  settings, tools, deliberate limits), never a planted fault's place, switch
  or answer.
- **Known issues and unresolved requirements,** in separate lists: confirmed
  defects, intentional behaviour, features in development, unclear
  requirements, requirements awaiting confirmation. An observed defect is
  never listed as intentional.
- **Change history:** dated, added to on every update and never rewritten.
  Each entry: date, contract version, commit (or "working tree, not
  committed"), the feature IDs touched, what was added, changed and removed,
  the behaviour before and after where it changed, regression risks, the tests
  that may need updating, and new testing ideas.
- **QA synchronization summary,** always last, short, for Vibium-Sandbox: the
  latest version; features added, changed and removed since the version
  before; changed business rules, workflows, validation and test-data needs;
  the automation likely affected; recommended new coverage; open questions.
  Feature IDs throughout.

**Versioning:** 1.0.0 first. Major: an incompatible change to the contract's
structure. Minor: the application's functionality or behaviour changed. Patch:
a correction to the document only. No new version when nothing relevant
changed. A change not yet committed is written as such, and never as live: the
live bank has what `main` has after its deploy.

**Sources, in this order:** his approved requirements (his words, the plans),
confirmed acceptance criteria, the product's docs (`README.md`, `docs/`,
`bank/openapi.json`), then as supporting evidence the tests, the code, and the
behaviour seen. Where they disagree, write the disagreement down and mark it
"needs clarification". The code is not right just because it exists: never
invent a rule, a workflow, a validation or an outcome, and keep confirmed
requirements apart from observations, assumptions and suggestions.

**Boundaries:** this repository only; never touch Vibium-Sandbox or other
testing setups; never start an outside QA agent; never change the application
in this step; never publish or upload the contract; never write commands for
the reading agent to run, or changes for it to make to either repository.

**Before finishing, check:**

1. `QA-CONTRACT.md` exists.
2. The inventory matches the application as it is now.
3. Every changed feature has an updated specification.
4. Removed features are marked `Removed`.
5. Feature IDs are kept, the three fixed ones included.
6. The change history is right.
7. The synchronization summary is current.
8. Nothing sensitive: no secret, password, token, personal or real customer
   data, and no planted fault's place, switch or answer.
9. `git check-ignore -v QA-CONTRACT.md` names the `.gitignore` line.
10. `git ls-files --error-unmatch QA-CONTRACT.md` fails (not tracked) and
    `git diff --cached --name-only` does not list it.
11. No other repository was read or changed.
12. The `Version:` and `Date:` lines and the `| Feature ID | Revision |` table
    are in the exact form above.

If the file is already tracked, say so plainly and keep the local file:
adding it to `.gitignore` does not take it out of git.

## 9. Report

Tell the user, in two or three lines: the path written, the **NOW** lines,
the README and feature pages updated (or "README: no change needed"), the
feedback memories saved, the stale paths fixed, and anything waiting on them.
Then this block, filled in:

```text
QA Contract
- File: QA-CONTRACT.md
- Status: Created / Updated / Unchanged
- Contract version:
- Features documented:
- Features added:
- Features modified:
- Features removed:
- Requirements needing clarification:
- Git ignored: Yes / No
- Git tracked: Yes / No
- Ready for Vibium synchronization: Yes / No
```

Do not commit or push; that is the user's call.
