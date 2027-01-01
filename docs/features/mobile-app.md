# Android banking app

[← Back to the README](../../README.md)

A native Android client for Sandbox Bank, built with React Native and Expo, and its Appium
test suite. The app implements the customer features of the web application on the same API,
accounts and seeded defects, and serves as a system under test for native mobile automation.

![The phone app on the Android emulator: sign in, Home, send money, the receipt, freezing a card, practice mode](../assets/mobile-app.gif)

## Features

Five tabs along the bottom:

| Tab          | What it holds                                                                                                                                                                                                                                      |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Home**     | The total balance, each account and its transactions, recent activity, the notifications bell; pull down to refresh                                                                                                                                |
| **Pay**      | Send money (with a check before sending and a receipt), pay a bill (payees, scheduled payments, recent payments), money requests (ask, pay, decline)                                                                                               |
| **Cards**    | Order a debit card, see its details, freeze and unfreeze it                                                                                                                                                                                        |
| **Practice** | The seeded defects: turn one on, then find it in the app; a filter for the ones on now, and one button to turn them all off                                                                                                                        |
| **More**     | Loans (a live quote, then ask), Insights, crypto (markets, a coin's chart, buy and sell, portfolio, wallet), the shop (products, cart, orders), support (ask, and reply until staff mark it solved), profile, settings, devices, practice progress |

The app implements 29 of the web application's 43 pages. The remaining 14 are staff and
developer pages (back office, users, audit, GraphQL, API keys) and are intentionally
web-only. `mobile/src/webPages.ts` lists every
website page and where it lives in the app.

Amounts and dates follow the customer's locale settings, for example `34.840,00 €` and
`13. Dez.` for euros in German format. All balances, rates, prices and limits are provided by
the API.

On the transfer form, the keyboard's **Next** key moves to the next box and
**Done** closes it. On every screen with boxes, the box in use and the button
that sends its form stay above the keyboard; on the two forms taller than the
screen, Loans and Edit profile, the button sits in a bar right above it. A link can open a screen:
`sandboxbank://open?screen=cards` opens Cards (signed out, it asks for the
sign-in first, then opens Cards); `mobile/src/links.ts` lists the screens a
link may name.

## API version compatibility

Installed clients can be older than the backend. The app therefore sends its version with
every request, and the backend declares the oldest version it supports:

- **The app's version** is written once, in `mobile/app.json` (`1.0.0`, and
  Android's build number, `versionCode` 1). Every call carries it in the
  `X-App-Version` header.
- **The bank's oldest supported version** is on `GET /api/bank/status`, as
  `oldestAppVersion` (`1.0.0` today, in `bank/appVersion.js`).
- **An older app** gets `426 APP_TOO_OLD` with both versions, before any of
  the bank's routes, and shows **Update required**: Your version, Required
  version, why it is shown, and **Check again**. The rest of the app is not accessible in this state.
  The bank's status and health checks still answer it.
- **The web application** sends no version and is not affected.

To reproduce: start the bank with `BANK_OLDEST_APP_VERSION=2.0.0`, open the app
(see [Getting started](#getting-started)), which then shows Update required. Start the bank
again without the setting and tap Check again: the app goes on to Sign in.

The order of a release is the app first, then the bank: the bank's oldest
version is raised only once the new app is out. A check on every pull request
fails if `mobile/app.json` would be refused by its own bank.

## Test architecture

```
npm run test:mobile
  → builds the app (only when its files changed)
  → starts the emulator (only when none is running), its Play Store off
  → WebdriverIO: starts a bank of the run's own on a free port
  → adb reverse: the phone's 127.0.0.1:4173 now reaches that bank
  → Appium (UiAutomator2) installs the app and drives it
  → each test makes its own customer by API, opens the app with its own
    run key (a deep link), then taps, types and reads the screen
  → one [RESULT] block per test, then everything it started stops
```

- **Locators:** each control has a `testID`, which Android
  shows as the element's resource-id, so a test finds `login-email` or
  `bank-total` by id. The ids match the website's `data-testid` values for
  the same thing.
- **Test isolation:** every test creates its own customer and its own run key,
  every test starts on a cleared app (signed out, Android's permissions asked
  again), and every run gets a fresh bank, the same rule as the website's
  tests.
- **Synchronization:** tests wait for an element or a response, never for a fixed time. Opening the app is done when the app itself is
  on the screen, not when Android says it was started.
- **Environment stability:** the emulator's Play Store updates the phone's own
  apps about two minutes after every start, and when it updates Android's web
  component, Android closes every app that uses it, in the middle of a test
  too. So it is off while the tests run, and on again after them.

<p align="center">
  <img src="../assets/mobile-tests.gif" alt="The phone tests running on the emulator: signing in, the profile and Android's permission question, signing out, Home with its balances, the shop's products" width="280" />
</p>
<p align="center">
  <sub>A real run of the tests on the emulator, at double speed.</sub>
</p>

The suite has 80 tests, organized by type in `tests/mobile/`:

| Suite                 | Tests | Scope                                                                                     |
| --------------------- | ----- | ----------------------------------------------------------------------------------------- |
| `smoke`               | 9     | Every screen opens with each part in place and no error; one test per section of the app  |
| `sanity`              | 34    | Every button, switch, choice and link responds as labeled; one test per screen            |
| `functional/positive` | 12    | User journeys that succeed                                                                |
| `functional/negative` | 11    | Refusals, an unreachable or incompatible backend, and the seeded defects                  |
| `non-functional`      | 14    | Device behavior: keyboard, Back button, rotation, background, permissions, screen readers |

Each of the 34 screens has one page object in `framework/mobile/pom/`, shared by every test that
uses it. Static checks on every pull request verify that each screen has a page object, a smoke test
and a sanity test, that no test looks up an element itself, and that every element id exists in the app.

The functional and non-functional tests cover:

| Area             | What the tests check                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Authentication   | Sign in by typing, a wrong password (the bank's own message), sign out (Back doesn't return), sign up                     |
| Onboarding       | End to end: create the account, send money, sign out, a wrong password, back in, all as it was; every mistake in the form |
| Home             | Each balance and the total as the bank reports them; pulling down shows a deposit made meanwhile                          |
| History          | The first of 30 deposits, found by scrolling and Show older                                                               |
| Scrolling        | Scrolling down and back never refreshes a long list; pulling down from the top does, once                                 |
| Send money       | A transfer with its receipt and both new balances; more than the balance refused; Next, Done and Back                     |
| The keyboard     | On each of the 13 forms, every box in turn: the box and its form's button are both above the keyboard                     |
| Cards            | The Freeze switch freezes the card at the bank, and back                                                                  |
| Back navigation  | Every screen behind More, Pay and Home; from a tab to Home; from Home out of the app and back, signed in                  |
| Device behavior  | Rotation keeps the form; the Home button and back; closing and reopening (still signed in)                                |
| Offline behavior | The app says it can't reach the bank, then works again                                                                    |
| Deep links       | A link opens Cards; signed out, it asks for the sign-in first                                                             |
| Permissions      | Allowing and denying Android's notification question                                                                      |
| Seeded defects   | `bankNotificationCount`, and the five about signing up and existing users, each armed for the test's run key              |
| Accessibility    | Everything tappable on the main screens has a name TalkBack can read                                                      |
| Crypto           | Buying a coin at the bank's price; the app holds what the bank holds                                                      |
| App versions     | On a bank that needs a newer app: Update required with both versions; Check again once the bank serves it                 |

Three more are in Python (`tests/mobile/test_phone.py`, Appium's Python client
with pytest): signing in, a transfer, and the Back button.

## Getting started

Prerequisites:

1. Java 17: `winget install --id Microsoft.OpenJDK.17 --exact`
2. Android Studio: `winget install --id Google.AndroidStudio --exact`, then
   in Android Studio make an emulator phone (Device Manager, "Medium Phone",
   API 37). The script looks for `Medium_Phone_API_37.0`; set `MOBILE_AVD` if
   yours has another name.
3. Windows Hypervisor Platform on (Windows Features), so the emulator runs
   fast.

Then:

| Command                                                              | What it does                                            |
| -------------------------------------------------------------------- | ------------------------------------------------------- |
| `npm run test:mobile`                                                | The phone tests, with the emulator in the background    |
| `npm run test:mobile:headed`                                         | The same, with the emulator's window on screen to watch |
| `npm run test:mobile:smoke` (or `:sanity`, `:functional`)            | One type of test                                        |
| `npm run test:mobile -- --spec tests/mobile/<folder>/<file>.spec.ts` | One test file                                           |
| `npm run test:mobile:py` (or `test:mobile:py:headed`)                | The 3 Python phone tests                                |

The first run installs the app's packages (in `mobile/`, never the root's) and
Appium's Android driver, and builds the app: a few minutes. After that, a
rebuild after an app change takes about a minute and a half (three when
`app.json` changed), and all 80 tests about 25 minutes (2027-01-01:
smoke and sanity together 13, the rest about 12). The Python tests
need the repo's Python set up once (`npm run py:setup`); the first run then
installs their pinned packages (`config/python-mobile-requirements.txt`, every
file checked by its SHA256) into `.venv`. Logs go to `.artifacts/mobile/`.

To use the app manually: `npm start`, start the emulator, run
`adb reverse tcp:4173 tcp:4173`, then open Sandbox Bank on the phone. The demo
people (like Maya) are read only, on the phone as on the website; create an
account in the app to do anything that changes money.

## Live build

`npm run mobile:live` builds a second app from the same code, **Sandbox Bank
Live**. It talks to the live bank instead of one on your PC, so a customer who
signs up in it is kept in the live bank's database and can log in on the website
too, and the other way round. It has its own name and Android id, so both apps fit
on one phone. The file is `.artifacts/live/SandboxBankLive.apk`, made for the
emulator for now.

The address is in one file, `mobile/src/address.live.ts`, which only that command
uses. Every other build, and so every test, has the PC's address
(`mobile/src/address.ts`); a check on every pull request keeps it that way.

## Source layout

| Part                    | Where                                                                                        |
| ----------------------- | -------------------------------------------------------------------------------------------- |
| The app                 | `mobile/` (its own `package.json`; Expo, React Native)                                       |
| Its screens             | `mobile/src/screens/`                                                                        |
| The website's page list | `mobile/src/webPages.ts`                                                                     |
| Tests                   | `tests/mobile/`, one folder per type, and `tests/mobile/test_phone.py` in Python             |
| Page objects            | `framework/mobile/pom/`, one per screen                                                      |
| Helpers                 | `framework/mobile/` (the WebdriverIO settings, the bank, the shared steps, the result block) |
| Python helpers          | `framework/python/mobile_fixtures.py`, `config/pytest-mobile.ini`                            |
| The run script          | `scripts/mobile/test.js`                                                                     |
| The gate's quick checks | `tests/e2e/infra/mobile-app.spec.ts`, `screen-tests.spec.ts`                                 |

## Scope and constraints

- It is never on the pull-request gate or the post-merge runs: an emulator is
  too heavy for them. It runs on your PC, or on GitHub when someone presses
  Run on the test runner's Mobile heading (Mobile Test, about 20 minutes; Mobile
  Smoke Test, Mobile Sanity Test, and Mobile Python Test, about 13: most of it is building the app and starting
  the emulator on a fresh machine). The gate only reads a few files, in
  seconds: every website page is in the app's list (a screen or web only),
  every address the app calls is in the bank's API, only the live build has the
  live bank's address, the app's built files stay out of git and the images, the app's version is one the bank serves, and
  every phone test prints its result block.
- Its tests never talk to the live site on Render or its database: only the live
  version does, and only a person opens that one.
- It doesn't change the bank's answers: the app uses the API the website uses.
  The one thing the bank does for the app alone is check its version.
- No iPhone (that needs a Mac), no Google Play, no cloud builds.
