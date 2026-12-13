# The phone app

[← Back to the README](../../README.md)

Sandbox Bank as an Android app, and the Appium tests that drive it. The app is
the website's customer side on a phone: the same bank, the same accounts, the
same planted bugs, through the same API. It exists to practise mobile test
automation on a real native app, not a web page in a wrapper.

## What is in the app

Five tabs along the bottom:

| Tab          | What it holds                                                                                                                                                                                          |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Home**     | The total balance, each account and its transactions, recent activity, the notifications bell; pull down to refresh                                                                                    |
| **Pay**      | Send money (with a check before sending and a receipt), pay a bill (payees, scheduled payments, recent payments), money requests (ask, pay, decline)                                                   |
| **Cards**    | Order a debit card, see its details, freeze and unfreeze it                                                                                                                                            |
| **Practice** | The planted bugs: turn one on, then find it in the app; a filter for the ones on now, and one button to turn them all off                                                                              |
| **More**     | Loans (a live quote, then ask), Insights, crypto (markets, a coin's chart, buy and sell, portfolio, wallet), the shop (products, cart, orders), support, profile, settings, devices, practice progress |

That is 29 of the website's 43 pages. The other 14 are staff and developer
pages (the back office, users, audit, GraphQL, API keys) and stay on the
website: they are not phone things. `mobile/src/webPages.ts` lists every
website page and where it lives in the app.

Every amount follows the customer's Settings, like the website: choose euros in
German style and Home shows `34.840,00 €` and `13. Dez.`. Nothing is fixed in
the app: every balance, rate, price and limit comes from the bank.

## How the tests work

```
npm run test:mobile
  → builds the app (only when its files changed)
  → starts the emulator (only when none is running)
  → WebdriverIO: starts a bank of the run's own on a free port
  → adb reverse: the phone's 127.0.0.1:4173 now reaches that bank
  → Appium (UiAutomator2) installs the app and drives it
  → each test makes its own customer by API, opens the app with its own
    run key (a deep link), then taps, types and reads the screen
  → one [RESULT] block per test, then everything it started stops
```

- **Finding things on screen:** each control has a `testID`, which Android
  shows as the element's resource-id, so a test finds `login-email` or
  `bank-total` by id. The ids match the website's `data-testid` values for
  the same thing.
- **Nothing shared:** every test makes its own customer and its own run key,
  and every run gets a fresh bank, the same rule as the website's tests.
- **No waiting by the clock:** a test waits for the element or the answer it
  needs, never for a fixed time.

The first test signs a new customer in by typing, then checks that Home greets
them by name with their accounts and that Profile shows who they are.

## Try it

You need, once:

1. Java 17: `winget install --id Microsoft.OpenJDK.17 --exact`
2. Android Studio: `winget install --id Google.AndroidStudio --exact`, then
   in Android Studio make an emulator phone (Device Manager, "Medium Phone",
   API 37). The script looks for `Medium_Phone_API_37.0`; set `MOBILE_AVD` if
   yours has another name.
3. Windows Hypervisor Platform on (Windows Features), so the emulator runs
   fast.

Then:

| Command                      | What it does                                            |
| ---------------------------- | ------------------------------------------------------- |
| `npm run test:mobile`        | The phone tests, with the emulator in the background    |
| `npm run test:mobile:headed` | The same, with the emulator's window on screen to watch |

The first run installs the app's packages (in `mobile/`, never the root's) and
Appium's Android driver, and builds the app: a few minutes. After that, a
rebuild after an app change takes about half a minute, and the test itself
about 12 seconds on a running emulator (measured 2026-12-13). Logs go to
`.artifacts/mobile/`.

To use the app by hand: `npm start`, start the emulator, run
`adb reverse tcp:4173 tcp:4173`, then open Sandbox Bank on the phone. The demo
people (like Maya) are read only, on the phone as on the website; create an
account in the app to do anything that changes money.

## Where it lives

| Part                    | Where                                                                      |
| ----------------------- | -------------------------------------------------------------------------- |
| The app                 | `mobile/` (its own `package.json`; Expo, React Native)                     |
| Its screens             | `mobile/src/screens/`                                                      |
| The website's page list | `mobile/src/webPages.ts`                                                   |
| Tests                   | `tests/mobile/*.spec.ts`                                                   |
| Screens and helpers     | `framework/mobile/` (the WebdriverIO settings, the bank, the result block) |
| The run script          | `scripts/mobile/test.js`                                                   |

## What it never does

- It is never on the pull-request gate or the post-merge runs: an emulator is
  too heavy for them. It runs on your PC.
- It never talks to the live site on Render or its database.
- It doesn't change the bank: the app uses the API the website uses.
- No iPhone (that needs a Mac), no Google Play, no cloud builds.
