# Android Test Runner app

[← Back to the README](../../README.md)

<p align="center">
  <img src="../assets/runner-app.gif" alt="The Test Runner app on the Android emulator: signing in, opening Functional, starting Sanity Test, watching it go from Queued to Running to Passed, then a run that fails and names the failed tests" width="300" />
</p>
<p align="center">
  <sub>A real run of its Appium tests on the emulator, at double speed. The runner operates in stub mode: the screens are real, and the executions are simulated.</sub>
</p>

A native Android client for the [remote test runner](test-runner.md). It uses the same API and
accounts as the web application and provides the same functionality. As a second system under
test beside the [banking app](mobile-app.md), it adds scenarios such as live status updates,
long console output, role-restricted screens and run cancellation.

```mermaid
flowchart LR
  phone["Test Runner app<br/>Android"] -- "the same /api/*<br/>the same cookie" --> runner["The test runner<br/>test-runner/server.js"]
  web["The runner's web page"] --> runner
  runner -- "starts the run" --> gha["GitHub Actions"]
  runner -- "accounts, sessions" --> db[("Neon<br/>its own database")]
```

## Navigation

| Tab           | What it has                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| **Dashboard** | How many runs, how many passed, what is running now, and the suites to start                                  |
| **Run**       | Everything to run, as suites, pages or single checks, in categories that open in place; a search; Run options |
| **History**   | Every run, newest first, with a search and a filter; a run opens with its steps, results and console output   |
| **Reports**   | The last 24 hours, 7 or 14 days, by flow, person and outcome: test results, why tests failed, the pass rate   |
| **Triage**    | What failed, sorted by the kind of failure, each with the known problem it looks like                         |
| **Settings**  | The account, light or dark, signing out; for an administrator, Users                                          |

## Choosing a suite

```mermaid
flowchart TD
  q{"What do you<br/>want to know?"}
  q -- "is the new version alive?" --> smoke["Smoke Test<br/>Functional"]
  q -- "does a whole flow work?" --> e2e["End-to-End (E2E) Test<br/>Functional"]
  q -- "how fast with many people?" --> perf["Load, Stress, Spike…<br/>Performance (k6)"]
  q -- "does the phone app work?" --> mobile["Mobile<br/>an emulator on GitHub, about 20 min"]
```

<sub>Every suite says in one line what it checks, how many tests it holds and
about how long it takes.</sub>

## Starting a run

```mermaid
flowchart LR
  a["1. Run tab"] --> b["2. Open a category<br/>(Functional…)"] --> c["3. Press a suite"] --> d["4. Run this?<br/>a reason, if you like"] --> e["5. Start run"]
  style d fill:#fde8e8,stroke:#d33
```

1. **Run** lists the categories: Functional, Non-Functional, Performance (k6),
   AI Agents and Mobile. A category opens in place.
2. **Run options** (above the list) choose the site, the browser and how many
   machines share the run. They stay as set for the next run.
3. Pressing a suite asks first: **Run this?**, with how many tests and how long.
   <sub>This is the step that starts a real run on GitHub on the live runner:
   it uses Actions minutes.</sub>
4. **Start run** opens the run's own screen.

## Run lifecycle

```mermaid
flowchart LR
  queued["Queued<br/>waiting for a machine"] --> plan["1. Plan"] --> tests["2. Tests"] --> report["3. Report"]
  report --> passed["Passed"]
  report --> failed["Failed<br/>the tests that failed,<br/>in the test's own words"]
  tests -. "Cancel run" .-> cancelled["Cancelled"]
```

The screen asks the runner every 5 seconds while a run goes, so it moves from
Queued to Passed or Failed by itself. **Console output** shows everything each
job printed, with Find. **Run again** starts the same run once more.

## Reports and triage

```mermaid
flowchart LR
  run["A failed run"] --> kind["The kind of failure<br/>signed out, wrong page,<br/>API timed out…"]
  kind --> known["The known problem<br/>it looks like"]
  known --> where["Where to look"]
  run --> reports["Reports<br/>24 hours, 7 or 14 days"]
```

Triage sorts failures by their kind and puts beside each the known problem it
looks like most, found by a keyword search over the runner's own notes. Reports
reads the last 24 hours, 7 or 14 days of runs, for one flow, one person or one
outcome: the test results, why tests failed, and the pass rate run by run.

## Accounts

- **One account, website and app.** Sign up in either, sign in in the other.
- **On the live runner,** people sign up with an invite code, and every account
  is kept in its own Neon database: it is still there after a restart or a
  deploy, and so is being signed in.
- **Passwords** are 10 to 200 characters, stored only as a hash. After 8 wrong
  tries, signing in waits 15 minutes.
- **An administrator** has Users in Settings: roles, new passwords, deleting an
  account, which signs that person out everywhere.

## Resilience

- **Cold start.** The live instance is suspended when idle, and its first response can take up
  to a minute. The app indicates this with "Waking up the test runner".
- **Keyboard handling.** The focused field and the submit button remain visible above the
  on-screen keyboard on every screen.
- **Offline behavior.** The app reports the lost connection, keeps the current content and
  resumes when the connection is restored.
- **Version compatibility.** The app sends its version with every request and shows "Update
  required" when the backend no longer supports it.
- **State preservation.** Rotation preserves form input, Back follows the navigation
  hierarchy, and the screen and session are restored after the app is closed.

## Test suite

57 Appium tests (WebdriverIO, UiAutomator2) in `tests/mobile-runner/`, on the
same emulator as the bank app's. Each test starts a runner of its own in stub
mode (a simulated GitHub API, so that no pipeline is triggered) and signs up its own users, and
a small relay between the phone and that runner counts the app's calls, can cut
the line, and can hold an answer the way a sleeping server does.

| Suite                 | Tests | Scope                                                                                         |
| --------------------- | ----- | --------------------------------------------------------------------------------------------- |
| `smoke`               | 5     | Every screen opens with each part in place and no error                                       |
| `sanity`              | 14    | Every button, drop-down, choice and link responds as labeled; one test per screen             |
| `functional/positive` | 14    | User journeys that succeed                                                                    |
| `functional/negative` | 9     | Refusals, an unreachable or incompatible backend, and restricted access                       |
| `non-functional`      | 15    | Device behavior: keyboard, Back button, rotation, background, pull to refresh, tab bar layout |

Each of the 12 screens has one page object in `framework/mobile/runner/pom/`, shared by every test
that uses it. Static checks on every pull request verify that each screen has a page object, a smoke
test and a sanity test, that no test looks up an element itself, and that every element id exists in
the app.

The functional and non-functional tests cover:

| What                | Checked                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Signing in and up   | Right and wrong passwords, the lock, an invite code, a runner that takes nobody; a new person's whole way                 |
| Kept accounts       | An account made in the app is there after the runner restarts, and signs in on the website                                |
| Run and History     | Opening categories, searching, starting a run, watching it pass or fail, cancelling it, console output                    |
| Users               | An administrator sees every account with its role; a plain user has no Users, and the runner refuses them                 |
| The phone itself    | Rotation, Back, leaving and coming back, no connection, pull to refresh, the keyboard on every screen, the tab bar's look |
| Versions and waking | "Update required" for an app too old; "Waking up the test runner" while the first answer is slow                          |

```powershell
npm run test:mobile:runner          # all 57
npm run test:mobile:runner:smoke    # one type: smoke, sanity or functional
```

About 22 minutes on this PC: smoke 2, sanity 5, the rest 14 (measured 2027-01-01;
`test:mobile:runner:headed` shows the emulator).
On a pull request no emulator runs: quick checks read the app's files in
seconds. Every entry in the runner's menu is a screen in the app, every call
the app makes is one the runner answers, and only the live build has the live
address.

## Build variants

| Build                | Command                       | Talks to                  | For                                    |
| -------------------- | ----------------------------- | ------------------------- | -------------------------------------- |
| **Test Runner**      | `npm run mobile:runner:build` | A runner on this PC       | The tests, on the emulator             |
| **Test Runner Live** | `npm run mobile:runner:live`  | The live runner on Render | Trying it on the emulator              |
| **For your phone**   | `npm run mobile:runner:phone` | The live runner on Render | A real Android phone: `TestRunner.apk` |

The phone build is made for a phone's chip, signed with a key that stays on
the PC that built it and never goes to GitHub, and copied to the Desktop. Copy
it to the phone and open it: Android asks once whether to allow the install. No
test ever builds, installs or opens a live build: its users are real, and Start
run starts a real run.

## Glossary

| Word            | Means                                                                    |
| --------------- | ------------------------------------------------------------------------ |
| **Suite**       | A named set of tests for one purpose: Smoke, Regression, Load…           |
| **Flow**        | Anything the runner can start: a suite, a page's tests or a single check |
| **Stub mode**   | The runner with a simulated GitHub API; no pipeline is triggered         |
| **Run key**     | The name of one run's own data, so two runs never share any              |
| **Invite code** | What a new person types to make an account on the live runner            |
| **Live build**  | The app made with the live runner's address                              |

## Scope and constraints

- It never reaches GitHub or Render in a test: each test has its own runner.
- It never holds a GitHub token: the runner starts the runs.
- It is never on the pull-request gate beyond the quick file checks.

The code is in `mobile-runner/`, and its tests' helpers in `framework/mobile/`.
