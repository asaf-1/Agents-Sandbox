# Insights: the bank's first microservice

[← Back to the README](../../README.md)

Where a customer's money went this month, next to last month: spending by
type, money in against money out, and the top payees, on Sandbox Bank's
Insights page (`/app/insights`, in the sidebar's Money group). The numbers come
from a second service, **Insights**: a small Node program of its own, with its
own folder, port, image, Kubernetes pod and Render service. The bank does the
security; the service only counts. If the service is slow or down, the bank
still works and Insights says so.

```mermaid
flowchart LR
  page["Insights page<br/>/app/insights"] --> bank["The bank<br/>GET /api/bank/insights"]
  bank -- "who is signed in?<br/>their rows only" --> db[("History")]
  bank -- "rows + shared secret<br/>2-second limit" --> svc["Insights service<br/>services/insights"]
  svc -- "totals" --> bank
  bank -. "no answer in 2 s" .-> fallback["available: false<br/>'try again in a minute'"]
```

## What the page shows

- **Spending this month** by type, with bars and each type's share: Bills,
  Shop (less its refunds), Cards, Coins, and Transfers to other people.
- **Money in and out:** deposits, transfers from others, loans and coin sales
  against what was spent, and what was kept.
- **This month against last month,** type by type: a green arrow up and the
  amount when this month is more, a red arrow down when it is less, a grey
  dash when it is the same (a screen reader hears "more", "less" or "The
  same").
- **Top payees:** where the money went, biggest first.

All accounts together, or Checking or Savings alone. Each person sees only
their own numbers. A move between your own Checking and Savings isn't
spending, and your opening balance isn't money in; the page says so in a short
note. "This month" is the calendar month in UTC.

## How it works

- **The bank** checks who is signed in, reads only that customer's history
  for this month and the one before, and sends it to the service. It waits 2
  seconds at most. Not set up, slow, down or broken, the bank still answers,
  with `available: false` and the reason, and nothing else in the bank
  depends on the service; its ready check never asks it.
- **The service** (`services/insights/`) is stateless: no database, no
  session, no data kept. It answers only a caller that sends the shared
  secret (`Authorization: Bearer <secret>`, compared in constant time), and
  it uses no npm packages, only Node's own modules.
- **In Kubernetes** it runs as its own Deployment, Service and NetworkPolicy
  (`sandbox-insights`): only the bank's pods may call it, it may call
  nothing, and its Secret is made at deploy time, or opened from Git
  where it is sealed, and never written down.
- **On Render** it is a third free service, `agents-sandbox-insights`. Free
  services sleep after 15 minutes, so the first Insights of the day may say
  "waking up, try again in a minute".

## Try it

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

The Python API tests drive the bank through a small SDK written by hand with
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

## Its planted bugs

Five of the bank's 59 planted bugs live in Insights, off for everyone and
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

## How it is tested

- `tests/e2e/app/api-insights-service.spec.ts`: the service alone (every
  figure is the sum of the rows the test sent; the secret; the limits).
- `api-bank-insights.spec.ts`: through the bank, including a service that
  hangs, drops the connection or fails, through a gate the test switches.
- `react-bank-insights.spec.ts` and `react-bank-insights-flow.spec.ts`: the
  page, its links, its fallback and its accessibility; the second only
  through the forms.
- `bank-insights-bugs.spec.ts`: each planted bug on with its run key, and off
  without it.
- Guards: `tests/e2e/infra/insights-service.spec.ts` (no packages, 127.0.0.1
  by default, the faults agree), `render-blueprint.spec.ts`, and the
  Terraform guards for its pod's security settings and network rules.

## What it never does

- Never reads the database or a session, and never keeps a customer's data.
- Never answers without the secret, and never listens beyond the machine
  unless a deploy says so.
- Never takes the bank down: a slow or broken service costs Insights only.
- The tests never point at the Render site.
