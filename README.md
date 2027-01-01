<p align="center">
  <img src="docs/assets/agents-sandbox-logo.png" alt="Agents-Sandbox: infrastructure and architecture for AI agents" width="640" />
</p>

<p align="center">
  <a href="https://github.com/asaf-1/Agents-Sandbox/releases/latest"><img src="https://img.shields.io/github/v/release/asaf-1/Agents-Sandbox?label=version&color=8957e5" alt="Latest version" /></a>
  <a href="CHANGELOG.md"><img src="https://img.shields.io/badge/changelog-dated-8957e5" alt="Changelog" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-all%20rights%20reserved-lightgrey" alt="All rights reserved" /></a>
  <img src="https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Playwright-1.66-2EAD33?logo=playwright&logoColor=white" alt="Playwright 1.66" />
  <img src="https://img.shields.io/badge/OpenAPI-3.1-6BA539?logo=openapiinitiative&logoColor=white" alt="OpenAPI 3.1" />
  <img src="https://img.shields.io/badge/Vitest-5-6E9F18?logo=vitest&logoColor=white" alt="Vitest 5" />
  <img src="https://img.shields.io/badge/tests-981%20passing-brightgreen" alt="981 tests passing" />
  <img src="https://img.shields.io/badge/Python-pytest%20%2B%20Playwright-3776AB?logo=python&logoColor=white" alt="Python: pytest and Playwright" />
  <img src="https://img.shields.io/badge/Appium-Android%20app-662D91?logo=appium&logoColor=white" alt="Appium: the Android app" />
  <img src="https://img.shields.io/badge/CI-4x4%20sharded-1f6feb" alt="CI 4x4 sharded" />
</p>

<p align="center">
  <b>An end-to-end QA automation platform: a full-stack banking application with seeded defects, and the AI agents, test suites, CI/CD and infrastructure that verify it.</b>
</p>

---

Agents-Sandbox is a testbed for AI-assisted quality engineering. It combines a
Node.js backend, a React frontend and an OpenAPI-documented JSON API with defects
that can be activated deterministically, and six Playwright agents that plan,
generate, diagnose, heal and report. The UI is not mocked, and the failures are
genuine.

The application under test is **Sandbox Bank**, a banking and crypto-exchange
application backed by PostgreSQL.
**[Live demo](https://agents-playground-app.onrender.com/app)**.

A **remote test runner** lets colleagues execute the suites on the CI pipeline from a
separate web application, without GitHub, repository or pipeline access.

## Demo

<p align="center">
  <img src="docs/assets/see-it.gif" alt="Sandbox Bank, practice mode, cards, API keys, the test runner and its reports and triage, a k6 load test, the website's tests inside a Kubernetes cluster watched in k9s, and tracing in Jaeger, one picture after another" width="900" />
</p>
<p align="center">
  <sub>Sandbox Bank, practice mode, cards, API keys, the test runner with its reports and triage, a k6 load test, the test suite running as Kubernetes Jobs in k9s, and a distributed trace in Jaeger. All screens are real; the test runner's executions are recorded in stub mode, and the load test and the cluster execution are real local runs.</sub>
</p>

## Quick start

```bash
npm install
npx playwright install chromium
npm run build        # builds the React surface at /app
npm start
```

| URL                              | What                        |
| -------------------------------- | --------------------------- |
| `http://127.0.0.1:4173/`         | Sandbox Bank, default route |
| `http://127.0.0.1:4173/app`      | React SPA: Sandbox Bank     |
| `http://127.0.0.1:4173/api/docs` | Swagger UI (OpenAPI 3.1)    |

## Commands

| Command                                                                    | What it does                                               |
| -------------------------------------------------------------------------- | ---------------------------------------------------------- |
| `npm start`                                                                | Serve the app on `127.0.0.1:4173`                          |
| `npm run dev:all`                                                          | Serve the application together with the Insights service   |
| `npm run build`                                                            | Build the React surface to `public/app`                    |
| `npm run dev:web`                                                          | Vite dev server for the React surface                      |
| `npm test`                                                                 | Full Playwright regression: 981 tests                      |
| `npm run test:ui-only` (or `test:ui-only:headed`)                          | 57 UI-only end-to-end tests, headless or headed            |
| `npm run py:setup`, then `npm run test:py` (or `test:py:headed`)           | Python suite: pytest and Playwright for Python             |
| `npm run test:mobile` (or `test:mobile:headed`)                            | Appium suite of the banking app, on an Android emulator    |
| `npm run test:mobile:smoke` (or `:sanity`, `:functional`)                  | One type of Appium test of the banking app                 |
| `npm run test:mobile:py` (or `test:mobile:py:headed`)                      | The same app, tested with Appium's Python client           |
| `npm run test:mobile:runner` (or `test:mobile:runner:headed`)              | Appium suite of the Test Runner app                        |
| `npm run test:mobile:runner:smoke` (or `:sanity`, `:functional`)           | One type of Appium test of the Test Runner app             |
| `npm run mobile:live`, `npm run mobile:runner:live`                        | Build either app against the live environment              |
| `npm run mobile:runner:phone`                                              | Signed Test Runner build for a physical Android device     |
| `npm run test:unit`                                                        | Vitest + Testing Library + MSW                             |
| `npm run test:smoke`                                                       | Smoke suite: every screen renders without errors           |
| `npm run test:sanity`                                                      | Sanity suite: the controls of every screen respond         |
| `npm run test:functional:positive` (or `:negative`)                        | Functional suites: user journeys, and error handling       |
| `npm run test:backend`                                                     | API suite: 47 spec files against the REST and GraphQL APIs |
| `npm run test:canary`                                                      | Post-merge canary suite                                    |
| `npm run k6:stress` (or `baseline`, `load`, `spike`, `soak`, `breakpoint`) | k6 performance test against an isolated local instance     |
| `npm run k8s:k9s`                                                          | Live view of the local Kubernetes cluster in k9s           |
| `npm run k8s:argocd`                                                       | Argo CD URL; copies the initial password to the clipboard  |
| `npm run k8s:version`                                                      | Show or change the deployed version; list rollback targets |
| `npm run k8s:gitops:test`                                                  | GitOps test suite: self-healing, pruning, access rules     |
| `npm run k8s:staging:up`                                                   | Second cluster (k3s), deployed by the same Argo CD         |
| `npm run k8s:promote`                                                      | Promote the development version to staging                 |
| `npm run k8s:test:jobs`                                                    | Run the suite inside the cluster, as seven Kubernetes Jobs |
| `npm run test:contract`                                                    | API contract tests                                         |
| `npm run test:visual`                                                      | Visual regression (opt-in)                                 |
| `npm run test:e2e:ui`                                                      | Playwright UI mode, for debugging                          |
| `npm run format:check`                                                     | Formatting check, enforced in CI                           |
| `npm run flows:list`                                                       | List every flow the remote runner can execute              |
| `npm run flows:check`                                                      | Verify that the flow catalog is current, enforced in CI    |
| `npm run test:flow -- --flow group-sanity`                                 | Execute a single flow locally                              |
| `npm run test:remote -- --flow group-sanity`                               | Execute it on a GitHub-hosted runner                       |
| `npm run test:runner`                                                      | The test runner's own end-to-end tests, in stub mode       |
| `npm run test:runner:smoke` (or `:sanity`, `:functional`)                  | One type of the test runner's own tests                    |
| `npm run test:runner:headed`                                               | The same, headed                                           |
| `npm run trace:up`                                                         | Start Jaeger locally (Docker)                              |
| `npm run trace:start`                                                      | Serve the application with tracing enabled                 |
| `npm run trace:down`                                                       | Stop Jaeger and discard its traces                         |
| `npm run test:tracing`                                                     | Tracing test suite, without Docker                         |
| `npm run test:traced -- <spec>`                                            | Run tests with tracing; each result links to its trace     |
| `npm run bug-hunt`                                                         | Automated exploratory crawl with five user roles           |
| `npm run bug-hunt:score -- <folder>`                                       | Score an AI exploratory session against the seeded defects |
| `npm run media:record`                                                     | Regenerate the documentation media                         |
| `npm run test:docker:e2e`                                                  | Full regression in the containerized runner                |

Agent scenarios, per-category runs, and the rest are in
[`docs/repo-guide.md`](docs/repo-guide.md#test-commands).

## Features

| Feature                                | Description                                                                                                                                                                                                                                                                                                                                                                               |
| -------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Sandbox Bank**                       | Full-stack banking and crypto-exchange application: accounts on PostgreSQL, cards, loans, trading, an e-commerce checkout with a back office, an audit log, a GraphQL API and a responsive layout. Contains 60 seeded defects, activated individually by difficulty level, with progress tracking per account.                                                                            |
| **Remote test runner**                 | Self-service web application for test execution on GitHub Actions: filtered suite selection, live run status, trend reports and failure triage. Invitation-based registration, with accounts persisted in Neon.                                                                                                                                                                           |
| **Kubernetes, Terraform and canaries** | Infrastructure as code: a kind cluster provisioned with Terraform, the test suite running in-cluster as Kubernetes Jobs, a canary deployment to a real cluster after every merge, and repository settings managed as code.                                                                                                                                                                |
| **Android banking app**                | Native client for Sandbox Bank, built with React Native and Expo, covering every customer page. Tested with Appium and WebdriverIO on an emulator, in TypeScript and Python.                                                                                                                                                                                                              |
| **Android Test Runner app**            | Mobile client for the remote test runner, with full feature parity and shared accounts. Available as a signed build for physical devices.                                                                                                                                                                                                                                                 |
| **GitOps with Argo CD**                | Continuous delivery to two Kubernetes clusters with Argo CD and Kustomize: automated sync, self-healing, pruning, promotion between environments, Git-based rollbacks to immutable, commit-tagged images, least-privilege access, and secrets encrypted in Git with Sealed Secrets.                                                                                                       |
| **AI QA agents**                       | Six agents (planner, generator, healer, diagnostician, reporter, senior leader) orchestrated through the `playwright-test` MCP server. They maintain the tests and never modify the application.                                                                                                                                                                                          |
| **CI/CD**                              | Pull-request workflow with a pre-push hook, a sharded pre-merge gate, an AI review gate, post-merge canaries, scheduled regression, and automated dependency updates that merge after passing their gates.                                                                                                                                                                                |
| **Insights microservice**              | Spending analytics in a separate Node.js service with its own image, deployment and network policy. Authenticated with a shared secret, and isolated by a timeout so that the bank degrades gracefully when it is unavailable.                                                                                                                                                            |
| **API and contract testing**           | OpenAPI 3.1 specification, with live responses validated against it by `ajv`. Covers the banking API, health checks, and the RBAC-protected back office.                                                                                                                                                                                                                                  |
| **Performance testing**                | k6 suites in six profiles: baseline, load, stress, spike, soak and breakpoint. Each run ends with a data-integrity check of the account balances.                                                                                                                                                                                                                                         |
| **Distributed tracing**                | OpenTelemetry instrumentation of every request and database query, correlated with the test steps on one timeline in Jaeger. Disabled by default.                                                                                                                                                                                                                                         |
| **Exploratory testing**                | Automated crawl with five user roles, or an AI-driven session (`/bug-hunt`). Findings carry confidence labels, and each run is scored against the seeded defects.                                                                                                                                                                                                                         |
| **Security scanning**                  | OWASP ZAP passive baseline scan of the web application, and Trivy scans of the infrastructure code. Report-only.                                                                                                                                                                                                                                                                          |
| **UI-only and Python suites**          | 57 end-to-end tests that use the UI exclusively, covering complete customer journeys, every screen, both sides of each flow and their error paths; and a pytest suite with Playwright for Python and a typed Python SDK for the API.                                                                                                                                                      |
| **Database**                           | PostgreSQL with versioned migrations: Neon in production, PGlite in memory for local and test environments.                                                                                                                                                                                                                                                                               |
| **Defect injection**                   | Deterministic faults, scoped to a single test through a `runKey`, across selectors, asynchronous state, i18n, accessibility, authentication and API contracts. Disabled by default.                                                                                                                                                                                                       |
| **Test architecture**                  | Suites organized by test type: API, smoke, sanity, functional (positive and negative) and non-functional. One shared page object per screen, a typed API client that mirrors the OpenAPI specification, and smoke and sanity coverage for all 43 web screens, all 34 screens of the Android banking app, and the remote test runner's web and Android clients. Enforced by static checks. |
| **Test isolation**                     | Every test provisions its own data, so suites run in parallel, in any order and repeatedly. Enforced by a static check.                                                                                                                                                                                                                                                                   |
| **Deterministic synchronization**      | No fixed waits, network-idle waits or forced actions: tests synchronize on application state. Enforced by a static check of tests, scripts and workflows.                                                                                                                                                                                                                                 |
| **Structured test results**            | Every test logs a `[RESULT]` block with its expected outcome, API calls and status codes, identifiers and final page. Secrets are redacted.                                                                                                                                                                                                                                               |

## Sandbox Bank

A practice environment for test engineers: a banking application with a crypto
exchange, simulated funds, persistent accounts and 60 seeded defects. The practice
guide explains the approach; the progress page lists the defects by level, activates
one at a time and stores the results per account. A per-user clock advances the date,
so that scheduled payments can be verified without waiting.

[Live demo](https://agents-playground-app.onrender.com/app) ·
[Documentation](docs/features/sandbox-bank.md) ·
[Database schema](docs/database.md)

## Remote test runner

Provides test execution to people who should not have repository access. Users sign in
to a separate application, select a suite and follow its execution on GitHub Actions.
Reports show the trend of the last two weeks, and triage ranks recurring failures and
retrieves similar known issues (retrieval-only RAG).

[Live instance](https://agents-playground-test-runner.onrender.com) (invitation code
required) ·
[Documentation](docs/features/test-runner.md) ·
[Setup guide](docs/remote-test-runner.md)

## Kubernetes, Terraform and canaries

Terraform provisions a local kind cluster with a Traefik ingress controller, and a canary
deploys every merge to an equivalent cluster on a GitHub runner. The test suite can run
inside the cluster as Kubernetes Jobs, monitored in k9s. Workloads run as non-root on a
read-only file system, restricted by network policies. An automated version check keeps
the toolchain current, reading each release from its official source.

[Documentation](docs/features/kubernetes.md)

## Android applications

**Sandbox Bank** is a React Native client with every customer page of the web
application. Its suite of 80 Appium tests, plus 3 in Python, follows the same architecture as
the web suite: one page object per screen, and smoke, sanity, positive, negative and
non-functional suites. It covers every screen, keyboard handling, navigation, rotation,
offline behavior, deep links, runtime permissions and API version compatibility: the
backend rejects unsupported client versions, and the app prompts for an update.

**Test Runner** is the mobile client of the remote test runner. Its 57 Appium tests follow
the same architecture, and each runs against an isolated runner instance in stub mode, so
that no pipeline is triggered.

Both suites run locally on an Android emulator. The banking app's suites can also run on
GitHub from the test runner. The pull-request gate performs static checks only.

[Banking app documentation](docs/features/mobile-app.md) ·
[Test Runner app documentation](docs/features/test-runner-app.md)

## GitOps with Argo CD

Git is the single source of truth for the local clusters. Argo CD compares their live state
with `main` and synchronizes the difference.

- **Automated sync and self-healing.** A merge is deployed automatically. Manual changes in
  the cluster are reverted within seconds, and resources removed from Git are pruned.
- **Multi-cluster promotion.** One Argo CD instance deploys to a development cluster (kind) and
  a staging cluster (k3s). Each declares its own version, and one command promotes a version
  from one to the other.
- **Versioned releases.** Every merge publishes immutable, commit-tagged images; one line
  in Git selects the deployed version, and a rollback is a revert.
- **Access control.** An Argo CD project restricts the source repository, the target
  namespaces and the resource kinds; the staging cluster grants a least-privilege account.
- **Encrypted secrets.** Sealed Secrets keeps credentials encrypted in Git; only the
  clusters can decrypt them.
- **Configuration rollouts.** Checksum annotations restart the workloads when their
  configuration or secret changes.

[Documentation](docs/features/kubernetes.md#gitops-with-argo-cd)

## AI QA agents

```
senior leader → pod plan → planner / generator or diagnostician → healer | reporter
```

The agents distinguish test drift from product defects. Drift, such as a renamed control,
slow or inconsistent data, or an expired session, is **healed**. Product defects are
**reported**. The scenarios run on Sandbox Bank's own pages: a renamed control, a broken
product page, an orders outage, and a price that violates its API schema.

[Agent definitions](.claude/agents/) ·
[Documentation](docs/repo-guide.md#ai-agents)

## Insights microservice

Computes spending statistics for the bank in a separate Node.js service without runtime
dependencies. The bank authorizes the user and sends only that user's transactions. When
the service does not respond within two seconds, the page reports that Insights is
unavailable and the rest of the application is unaffected. In Kubernetes the two run as
separate workloads; in the hosted deployment the bank runs the same calculation module
in-process, which avoids the cold starts of the free tier. `npm run dev:all` starts both
services.

[Documentation](docs/features/insights.md)

## Performance testing

k6 simulates concurrent users against an isolated instance that each run starts itself.
Six profiles cover baseline, load, stress, spike, soak and breakpoint. Every run reports
response times, error rate and a data-integrity check of the balances. Tests run locally or
on a GitHub runner, never against the production environment.

[Documentation](docs/features/load-tests.md)

## Distributed tracing

Shows why a request succeeded or failed, not only its status code. OpenTelemetry records
each request with its database queries, and `npm run test:traced` links every test result to
its trace in Jaeger, with the test steps on the same timeline. Local only, and disabled by
default.

[Documentation](docs/features/tracing.md)

## Exploratory testing

An automated crawl exercises the application with five user roles in parallel and reports
crashes, server errors, console errors and broken links, each with a confidence label and a
fingerprint. The `/bug-hunt` skill adds an AI-driven black-box session that targets logic
defects, such as incorrect amounts and missing authorization. Both are scored against the
seeded defects. The first AI session identified 17 seeded defects and two genuine ones,
which have since been fixed.

[Documentation](docs/features/bug-hunt.md)

## UI-only and Python suites

The UI-only suite performs every step through the user interface, including the staff side of
each flow in a second browser; a static check rejects any API call. The Python suite covers
the same application with pytest and Playwright for Python, through the UI, the API or both,
using a Python SDK. All Python dependencies are pinned by hash.

[Documentation](docs/features/ui-only-and-python-tests.md)

## Documentation

| Document                                                                                 | Content                                                         |
| ---------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| [`docs/repo-guide.md`](docs/repo-guide.md)                                               | Repository reference: components, paths, commands and CI rules  |
| [`docs/features/sandbox-bank.md`](docs/features/sandbox-bank.md)                         | Sandbox Bank: functional documentation                          |
| [`docs/features/mobile-app.md`](docs/features/mobile-app.md)                             | Android banking app and its Appium suite                        |
| [`docs/features/insights.md`](docs/features/insights.md)                                 | Insights microservice and the Python SDK                        |
| [`docs/features/test-runner.md`](docs/features/test-runner.md)                           | Remote test runner: user documentation                          |
| [`docs/features/test-runner-app.md`](docs/features/test-runner-app.md)                   | Android Test Runner app and its Appium suite                    |
| [`docs/features/kubernetes.md`](docs/features/kubernetes.md)                             | Kubernetes, Terraform, GitOps, canary and automation            |
| [`docs/features/tracing.md`](docs/features/tracing.md)                                   | Distributed tracing with OpenTelemetry and Jaeger               |
| [`docs/features/bug-hunt.md`](docs/features/bug-hunt.md)                                 | Exploratory testing, automated and AI-driven                    |
| [`docs/features/load-tests.md`](docs/features/load-tests.md)                             | Performance testing with k6: profiles, limits, integrity checks |
| [`docs/features/ui-only-and-python-tests.md`](docs/features/ui-only-and-python-tests.md) | UI-only suite, and the Python suite with pytest                 |
| [`docs/test-cases.md`](docs/test-cases.md)                                               | Test case catalog with expected results, and the seeded defects |
| [`docs/database.md`](docs/database.md)                                                   | Database schema                                                 |
| [`docs/remote-test-runner.md`](docs/remote-test-runner.md)                               | Remote test runner: pipeline, flows and deployment              |
| [`docs/ai-infrastructure-runbook.md`](docs/ai-infrastructure-runbook.md)                 | Operational inventory for agents and operators                  |
| [`docs/pre-merge-review-and-canary.md`](docs/pre-merge-review-and-canary.md)             | Delivery process: pre-push, review, merge and canary            |
| [`docs/react-surface-defects.md`](docs/react-surface-defects.md)                         | Defect injection reference                                      |
| [`docs/flow-naming.md`](docs/flow-naming.md)                                             | Test flow naming conventions                                    |
| [`CHANGELOG.md`](CHANGELOG.md)                                                           | Release history                                                 |

## Contributing

Changes reach `main` through a pull request from a feature branch. The pre-push
hook runs formatting and the full Playwright suite; `PR Validation / Pre-Merge
Gate` and `AI Review Gate / Current Head Review` must both pass for the exact
head SHA. Details in
[`docs/pre-merge-review-and-canary.md`](docs/pre-merge-review-and-canary.md).

## Changelog

Release notes:
**[github.com/asaf-1/Agents-Sandbox/releases](https://github.com/asaf-1/Agents-Sandbox/releases)**.
The complete history is in [`CHANGELOG.md`](CHANGELOG.md).

## License

All rights reserved. The source code is public for reference and may not be copied or
reused without permission. See [LICENSE](LICENSE).
