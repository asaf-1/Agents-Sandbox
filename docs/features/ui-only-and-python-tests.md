# UI-only and Python suites

[← Back to the README](../../README.md)

Two suites that complement the main Playwright suite, whose tests prepare their data through
the API.

- **UI-only tests (TypeScript):** 57 Playwright tests that use the user interface exclusively, from registration
  to verification, without API calls. They cover complete customer journeys, every screen, both
  sides of each flow (sender and recipient, requester and payer, customer and staff) and the
  errors along the way.
- **The Python suite:** 15 tests with [pytest](https://pytest.org) and
  Playwright for Python. A test can use the page, the API, or both in one flow,
  and the Insights tests use the bank's own Python SDK.

```mermaid
flowchart LR
  ui["UI-only test<br/>form, clicks, screen"] --> page["The bank's pages"]
  py["Python test<br/>pytest"] --> page
  py --> api["The bank's API"]
  guard{"Guard:<br/>touches the API?"} -. fails the file .-> ui
```

## UI-only suite

Each file's `describe` carries the `@ui-only` tag, so they can be run on
their own:

```bash
npm run test:ui-only          # hidden browser, all cores
npm run test:ui-only:headed   # a visible Chrome, one test at a time
```

Successful flows, in `tests/e2e/functional/positive/`:

| File                                                                                 | The flows                                                                                                                                                              |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `customer-journey-ui-only.spec.ts`                                                   | A whole customer's way: saves, pays a bill, buys a coffee and shops, and every cent adds up; a loan the Admin approves pays for something the customer couldn't afford |
| `react-bank-new-user-flow.spec.ts`                                                   | A new person's whole way: sign up, move money, log out, come back; a double click makes one account                                                                    |
| `react-bank-transfer-flow.spec.ts`                                                   | Checking to Savings with Back; money to another customer, their bell and history                                                                                       |
| `react-bank-account-page.spec.ts`                                                    | Add funds and the CSV statement; a new account                                                                                                                         |
| `react-bank-requests-form.spec.ts`                                                   | The asker cancels; the payer pays; the payer declines                                                                                                                  |
| `react-bank-loans-flow.spec.ts`                                                      | Ask with a quote; the Admin approves                                                                                                                                   |
| `react-bank-cards-flow.spec.ts`                                                      | A card's limit, purchases, declines, freeze; the bank freezes it                                                                                                       |
| `react-bank-insights-flow.spec.ts`                                                   | Insights signed out and back; a new customer's empty month; money moved with the forms, read from both accounts                                                        |
| `react-bank-markets-wallet-flow.spec.ts`                                             | Buy Bitcoin; the portfolio; a swap; a send to another customer                                                                                                         |
| `react-bank-shop-order-page.spec.ts`                                                 | An order's own page                                                                                                                                                    |
| `react-bank-shop-staff-flow.spec.ts`                                                 | The customer buys; the Admin packs and refunds; the customer sees each step                                                                                            |
| `react-bank-staff-flow.spec.ts`                                                      | The Admin locks and unlocks a customer; the Audit log; Books                                                                                                           |
| `react-bank-support-form.spec.ts`                                                    | Send a ticket; staff answer from the inbox; the customer replies; Solved; a history line reported                                                                      |
| `react-bank-settings-devices.spec.ts`                                                | Euros and German format on other screens; a second browser signed out                                                                                                  |
| `react-bank-profile-form-positive.spec.ts`, `react-bank-payee-form-positive.spec.ts` | Cancel keeps the profile; Cancel on Delete keeps the payee                                                                                                             |
| `react-bank-developer-flow.spec.ts`                                                  | The GraphQL explorer; an API key made, shown once, revoked                                                                                                             |

Error paths, in `tests/e2e/functional/negative/`:

| File                                                                                                                                | The flows                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `transfer-flow-negative.spec.ts`                                                                                                    | Every wrong transfer refused with its reason; money spent in another tab before Confirm                  |
| `markets-wallet-flow-negative.spec.ts`                                                                                              | Buying, selling, sending and swapping more than there is; wrong addresses; the bank's reason on the page |
| `loans-flow-negative.spec.ts`, `react-bank-loans-flow-negative.spec.ts`                                                             | A loan outside the limits; a fourth waiting request; the Admin rejects with a reason                     |
| `shop-flow-negative.spec.ts`, `react-bank-shop-order-page-negative.spec.ts`                                                         | More than the stock or the balance; a product that sells out in the cart; an order that doesn't exist    |
| `staff-flow-negative.spec.ts`                                                                                                       | A customer kept out of every staff screen; Support can't lock a customer                                 |
| `developer-flow-negative.spec.ts`                                                                                                   | Broken queries in the explorer; an API key without a real name                                           |
| `react-bank-new-user-flow-negative.spec.ts`, `react-bank-sign-in-form.spec.ts`                                                      | Every mistake in the sign-up form, then fixed; a wrong password; sent to log in and brought back         |
| `react-bank-account-page-negative.spec.ts`, `react-bank-requests-form-negative.spec.ts`, `react-bank-support-form-negative.spec.ts` | Someone else's account; a request's errors; a ticket's errors and someone else's ticket                  |
| `react-bank-profile-form.spec.ts`, `react-bank-payee-form.spec.ts`                                                                  | A country the bank refuses; the payee form's errors                                                      |

Flows between two users run in two browser contexts, each registered through the UI.
Staff sign in with the bank's own Log in form. Their helpers are in
`framework/helpers/bankUi.ts`.

**The guard** (`tests/e2e/infra/ui-only-specs.spec.ts`) reads every file
tagged `@ui-only` and fails it if it reaches the API: the `request` fixture,
`page.request`, `fetch`, or a helper from `framework/helpers/bank.ts` that
takes a request. It first verifies itself against a deliberately invalid file, to rule out false negatives. One exception, for test data: a shop test asks the
`ownProduct` fixture for a product of its own before it opens the page (no
screen makes products), and the guard checks that fixture makes that one call
and nothing else.

**Defect detected by this suite.** The Support test sends a ticket, then clicks Support in
the breadcrumb. The list still said "No tickets yet." until a reload, because
the page never refreshed it after sending. An API-set-up test couldn't see it,
because it never used the form. Fixed on 2026-12-01; the test proves it.

**A second one, on 2027-01-01.** The error-path tests found that the Wallet said nothing when the bank
refused a send or a swap for a reason that belongs to no single field, such as not enough coin. The
page now shows the bank's reason above the button, and the old behavior is kept as a seeded defect
(`bankWalletSilentRefusal`).

## Python suite

```bash
npm run py:setup          # once: .venv/ with the pinned packages
npm run test:py           # every Python test, hidden browser
npm run test:py:headed    # the same, in a visible Chrome
npm run test:py -- -k transfer   # only tests with "transfer" in the name
```

- **Where things are:** the tests in `tests/python/` (only `test_*.py`
  files), the helpers and fixtures in `framework/python/`, the settings in
  `config/pytest.ini`.
- **Its own bank:** the suite starts its own copy of the bank on a free port,
  on an in-memory database, with the Insights service beside it on a port of
  its own. It never uses port 4173 or a real database.
- **The bank's Python SDK:** `framework/python/bank_sdk/`, written by hand
  with httpx: a method per API call, and `BankApiError` with the status and
  the bank's code when the answer isn't the one the API documents. The
  `new_client` fixture gives a test a client of its own per customer, and
  `own_product` a product nobody else buys. See the
  [Insights documentation](insights.md).
- **Pinned packages:** `config/python-requirements.txt` pins each package to
  one version with the SHA256 of each file pip may install, on Windows and on
  Linux. pip refuses anything else (`--require-hashes`).
  `npm run infra:report` lists any package with a newer version; they are
  moved by hand, each with its hashes.
- **The same result block:** each test prints the same `[RESULT]` block as the
  TypeScript tests: what it expected, each API call with its status, the IDs it
  used, and the page it ended on.
- **One test, page and API together:**
  `test_money_moved_on_the_page_shows_in_the_apis_history_and_balances` moves
  money on the Transfer page, then asks the API for the balances and the
  history.

| File                   | Tests | What                                                                                            |
| ---------------------- | ----- | ----------------------------------------------------------------------------------------------- |
| `test_bank_ui.py`      | 5     | Sign up, sign out and in, a transfer, a bill, a log-in redirect                                 |
| `test_bank_api.py`     | 6     | Sign-up, a wrong password, a transfer, zero refused, someone else's account, signed out         |
| `test_bank_both.py`    | 1     | Money moved on the page, checked through the API                                                |
| `test_insights_api.py` | 3     | Through the SDK: every Insights figure equals the history added up; an own move; someone else's |

## In the test runner

The [test runner](test-runner.md) shows the Python tests under **Functional**,
each right after its TypeScript twin, with a small Python icon:

- **Python API Test**, after API Test: every `tests/python/test_*_api.py`.
- **Python End-to-End (E2E) Test**, after End-to-End Test: every other
  `tests/python/test_*.py`.

A new Python file joins its suite by its name, with nothing to edit. Pressing
Run sets Python up on the GitHub machine by itself.

## On GitHub

- **Python Tests** (`python-tests.yml`) runs the suite by hand, and once a day
  inside the Daily Regression. By hand it can run every test (`all`, the
  default) or one suite: `api` (the files ending `_api.py`) or `e2e` (the
  rest). The daily run always runs all of them.
- It is never on a pull request. The Python tests repeat checks the
  Playwright suite already makes, so they don't slow down every PR.
- The UI-only tests are part of the normal suite, so they run on every PR
  like every other Playwright test.

## Scope and constraints

- A UI-only test never calls the API, and its guard makes sure of it.
- The Python suite never touches a real database or the live site.
- No package is installed unless its exact file and hash are listed.
