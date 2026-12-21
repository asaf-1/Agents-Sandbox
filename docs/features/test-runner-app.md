# The Test Runner app

[← Back to the README](../../README.md)

<p align="center">
  <img src="../assets/runner-app.gif" alt="The Test Runner app on the Android emulator: signing in, opening Functional, starting Sanity Test, watching it go from Queued to Running to Passed, then a run that fails and names the failed tests" width="300" />
</p>
<p align="center">
  <sub>A real run of its Appium tests on the emulator, at double speed. The runner is in stub mode, so the runs are pretend; the screens are the real ones.</sub>
</p>

The [test runner](test-runner.md) as an Android app: the same runner, the same
accounts, the same runs, on a phone. It calls the same `/api/*` the runner's
web page calls, so the runner did not change for it, and one account works in
both. Like the bank's [phone app](mobile-app.md), it exists to practise mobile
test automation on a real native app, with different things to test: a screen
that changes by itself while a run goes, long console output, a screen only an
administrator sees, and stopping a run.

```mermaid
flowchart LR
  phone["Test Runner app<br/>Android"] -- "the same /api/*<br/>the same cookie" --> runner["The test runner<br/>test-runner/server.js"]
  web["The runner's web page"] --> runner
  runner -- "starts the run" --> gha["GitHub Actions"]
  runner -- "accounts, sessions" --> db[("Neon<br/>its own database")]
```

## The six tabs

| Tab           | What it has                                                                                                   |
| ------------- | ------------------------------------------------------------------------------------------------------------- |
| **Dashboard** | How many runs, how many passed, what is running now, and the suites to start                                  |
| **Run**       | Everything to run, as suites, pages or single checks, in categories that open in place; a search; Run options |
| **History**   | Every run, newest first, with a search and a filter; a run opens with its steps, results and console output   |
| **Reports**   | The last 24 hours, 7 or 14 days, by flow, person and outcome: test results, why tests failed, the pass rate   |
| **Triage**    | What failed, sorted by the kind of failure, each with the known problem it looks like                         |
| **Settings**  | The account, light or dark, signing out; for an administrator, Users                                          |

## Which test do I want?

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

## The life of a run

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

## From results to Reports and Triage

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

## On a phone that is busy, slow or old

- **Waking up.** The live runner is on a free server that sleeps when nobody uses
  it, and its first answer can take up to a minute. The app says so ("Waking up
  the test runner") instead of a spinner alone.
- **The keyboard never hides a button.** While a box is in use, the box and the
  button that sends its form stay above the keyboard, on every screen.
- **No connection.** The app says it can't reach the runner, keeps what it was
  showing, and carries on when the connection is back.
- **Update required.** The app sends its version on every call. When the runner
  no longer serves it, the app shows "Update required" instead of breaking.
- **Turning the phone** keeps what was typed and chosen; **Back** goes where a
  person expects; **leaving and coming back**, even after closing the app, finds
  the same screen, still signed in.

## Its tests

38 Appium tests (WebdriverIO, UiAutomator2) in `tests/mobile-runner/`, on the
same emulator as the bank app's. Each test starts a runner of its own in stub
mode (a pretend GitHub, so no real run starts) and signs up its own users, and
a small relay between the phone and that runner counts the app's calls, can cut
the line, and can hold an answer the way a sleeping server does.

| What                | Checked                                                                                                                   |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Signing in and up   | Right and wrong passwords, the lock, an invite code, a runner that takes nobody; a new person's whole way                 |
| Kept accounts       | An account made in the app is there after the runner restarts, and signs in on the website                                |
| Run and History     | Opening categories, searching, starting a run, watching it pass or fail, cancelling it, console output                    |
| Users               | An administrator sees every account with its role; a plain user has no Users, and the runner refuses them                 |
| The phone itself    | Rotation, Back, leaving and coming back, no connection, pull to refresh, the keyboard on every screen, the tab bar's look |
| Versions and waking | "Update required" for an app too old; "Waking up the test runner" while the first answer is slow                          |

```powershell
npm run test:mobile:runner
```

About 15 minutes on this PC (`test:mobile:runner:headed` shows the emulator).
On a pull request no emulator runs: quick checks read the app's files in
seconds. Every entry in the runner's menu is a screen in the app, every call
the app makes is one the runner answers, and only the live build has the live
address.

## Three builds of one app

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

## Words you will see

| Word            | Means                                                                    |
| --------------- | ------------------------------------------------------------------------ |
| **Suite**       | A named set of tests for one purpose: Smoke, Regression, Load…           |
| **Flow**        | Anything the runner can start: a suite, a page's tests or a single check |
| **Stub mode**   | The runner with a pretend GitHub, for tests: nothing real is started     |
| **Run key**     | The name of one run's own data, so two runs never share any              |
| **Invite code** | What a new person types to make an account on the live runner            |
| **Live build**  | The app made with the live runner's address                              |

## What it never does

- It never reaches GitHub or Render in a test: each test has its own runner.
- It never holds a GitHub token: the runner starts the runs.
- It is never on the pull-request gate beyond the quick file checks.

The code is in `mobile-runner/`, and its tests' helpers in `framework/mobile/`.
