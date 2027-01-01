# Insights microservice

[← Back to the README](../../README.md)

Insights provides monthly spending analytics for Sandbox Bank: spending by category, cash flow
and top payees, compared with the previous month (`/app/insights`). The statistics are computed
by a separate, stateless Node.js service with its own image and Kubernetes workload. The bank
handles authentication and authorization, and degrades gracefully when the service is
unavailable. In the hosted deployment the bank runs the same calculation module in-process, so
results are immediate.

```mermaid
flowchart LR
  page["Insights page<br/>/app/insights"] --> bank["The bank<br/>GET /api/bank/insights"]
  bank -- "who is signed in?<br/>their rows only" --> db[("History")]
  bank -- "rows + shared secret<br/>2-second limit" --> svc["Insights service<br/>services/insights"]
  svc -- "totals" --> bank
  bank -. "no answer in 2 s" .-> fallback["available: false<br/>'try again in a minute'"]
```

## Functionality

- **Spending this month** by type, with bars and each type's share: Bills,
  Shop (less its refunds), Cards, Coins, and Transfers to other people.
- **Money in and out:** deposits, transfers from others, loans and coin sales
  against what was spent, and what was kept.
- **This month against last month,** type by type: a green arrow up and the
  amount when this month is more, a red arrow down when it is less, a grey
  dash when it is the same (a screen reader hears "more", "less" or "The
  same").
- **Top payees:** where the money went, biggest first.

The view covers all accounts, or Checking or Savings individually. Users see only their own
data. A move between your own Checking and Savings isn't
spending, and your opening balance isn't money in; the page says so in a short
note. "This month" is the calendar month in UTC.

## Architecture

- **The bank** checks who is signed in, reads only that customer's history
  for this month and the one before, and sends it to the service. It waits 2
  seconds at most. If the service is not configured, slow or unavailable, the bank still responds,
  with `available: false` and the reason, and nothing else in the bank
  depends on the service; its ready check never asks it.
- **The service** (`services/insights/`) is stateless: no database, no
  session, no data kept. It answers only a caller that sends the shared
  secret (`Authorization: Bearer <secret>`, compared in constant time), and
  it uses no npm packages, only Node's own modules.
- **In Kubernetes** it runs as its own Deployment, Service and NetworkPolicy
  (`sandbox-insights`): only the bank's pods may call it, it may call
  nothing, and its Secret is generated at deploy time or decrypted from Git, and never stored in
  plain text.
- **On Render** the bank runs the service's calculation module
  (`services/insights/insights.js`) in-process, enabled by `INSIGHTS_BUILT_IN=true` in
  `render.yaml`. Free services there sleep after 15 minutes and take about a minute to start,
  so a remote call regularly met a cold start and the page reported Insights as unavailable.
  One module serves both deployment modes, so the figures are identical. The standalone service,
  `agents-sandbox-insights`, remains deployed but idle; removing the setting restores the remote
  call.

### Deployment modes

| Environment                       | Mode       | Where the statistics are computed       |
| --------------------------------- | ---------- | --------------------------------------- |
| Local (`npm run dev:all`), Docker | Remote     | The Insights service, on port 4175      |
| Kubernetes (development, staging) | Remote     | The `sandbox-insights` pods             |
| Hosted (Render)                   | In-process | The bank, with the service's own module |

## Getting started

```bash
npm run build
npm run dev:all
```

`dev:all` starts the service on `127.0.0.1:4175` and the bank on
`127.0.0.1:4173`, with a fresh random secret. Open
`http://127.0.0.1:4173/app`, log in as the demo customer
(`maya@sandboxbank.test`, `demo1234`), then Money → Insights.

It also runs in Docker (`docker compose --profile services up --build
sandbox-bank sandbox-insights`, the bank on port 4373) and in the local
Kubernetes cluster (`npm run k8s:deploy`, or `npm run k8s:tf:local` with
Terraform); see the [Kubernetes documentation](kubernetes.md).

## The Python SDK

The Python API tests use a typed SDK built on
[httpx](https://www.python-httpx.org) (Encode's free HTTP client):
`framework/python/bank_sdk/`. One method per call (`register`, `transfer`,
`pay_bill`, `checkout`, `refund_order`, `insights` and the rest), plain values
in, the bank's JSON out. Each call expects the status `bank/openapi.json`
documents for it; any other answer raises `BankApiError` with the status, the
bank's code and its message.

```python
from bank_sdk import BankClient

with BankClient("http://127.0.0.1:4173") as bank:
    bank.login("maya@sandboxbank.test", "demo1234")
    print(bank.insights()["insights"]["spentCents"])
```

`tests/python/test_insights_api.py` uses it: every Insights figure equals the
customer's own history added up by hand, a move between your own accounts is
spending only when one account is shown, and someone else's account is
refused. See the [UI-only and Python tests documentation](ui-only-and-python-tests.md).

## Seeded defects

Five of the bank's 60 seeded defects live in Insights, off for everyone and
armed per run key only, like the rest:

| Bug                          | Level  | What goes wrong                                                   |
| ---------------------------- | ------ | ----------------------------------------------------------------- |
| `insightsOpeningCounted`     | Easy   | The opening balance counts as money in                            |
| `insightsShareOfIncome`      | Easy   | The spending shares are of money in, so they don't add up to 100% |
| `insightsOwnTransferCounted` | Medium | A move to your own Savings counts as spending and as income       |
| `insightsRefundAsSpend`      | Hard   | A shop refund adds to Shop instead of lowering it                 |
| `insightsAccountIdor`        | Hard   | Insights answers for another customer's account                   |

The service holds no run keys, so the bank sends the ones armed for its caller
with each call; the service takes only its own three names, behind the secret.

## Test coverage

- `tests/backend/api/api-insights-service.spec.ts`: the service alone (every
  figure is the sum of the rows the test sent; the secret; the limits).
- `api-bank-insights.spec.ts`: through the bank, including a service that
  hangs, drops the connection or fails, through a gate the test switches.
- `react-bank-insights-built-in.spec.ts`: the in-process mode, as on Render. The page shows the
  month's figures while the remote service never answers, and the seeded defects still follow
  their run key.
- `react-bank-insights.spec.ts` and `react-bank-insights-flow.spec.ts`: the
  page, its links, its fallback and its accessibility; the second only
  through the forms.
- `bank-insights-bugs.spec.ts`: each seeded defect on with its run key, and off
  without it.
- Guards: `tests/e2e/infra/insights-service.spec.ts` (no packages, 127.0.0.1
  by default, the faults agree), `render-blueprint.spec.ts` (the hosted mode and the module in
  the bank's image), and the
  Terraform guards for its pod's security settings and network rules.

## Security and constraints

- The service never reads the database or a session, and never keeps a customer's data.
- Never answers without the secret, and never listens beyond the machine
  unless a deploy says so.
- Never affects the bank's availability: a slow or failed service affects Insights only.
- The tests never point at the Render site.
