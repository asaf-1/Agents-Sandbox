# Kubernetes, Terraform and the canary

[← Back to the README](../../README.md)

The app also runs inside a real Kubernetes cluster. kind runs the cluster as a
Docker container on your machine, and Terraform builds it. No cloud account; the
one secret on GitHub is a read-only Docker Hub token, so the
canary's image downloads are not rate-limited as anonymous ones are.

```mermaid
flowchart LR
  up["npm run k8s:tf:up"] --> tf["Terraform<br/>cluster, ingress<br/>controller, ArgoCD"]
  tf --> kind["kind cluster"]
  git["main on GitHub<br/>k8s/ and one version line"] -- "ArgoCD deploys it" --> kind
  store["GitHub's image store<br/>every version of the bank"] --> kind
  kind --> direct["127.0.0.1:4273<br/>the bank"]
  kind --> host["127.0.0.1:4280<br/>bank.local and<br/>argocd.localhost"]
```

- **Terraform** (`terraform/`) builds the cluster from `kind/kind-config.yaml` and
  installs the ingress controller and ArgoCD, which deploys every manifest in
  `k8s/` from Git (see [GitOps](#gitops-with-argocd) below). Without ArgoCD, as in
  `k8s:tf:local`, `k8s:tf:full` and the canary, Terraform loads images built on the
  spot and applies those manifests itself, unchanged. It is six modules — `cluster`, `ingress`,
  `argocd`, `sealed-secrets`, `app` and `gitops` — under one short root that reads the files, so a
  managed cluster would swap only `cluster`. Run it
  again with nothing changed and the app is left alone (only ingress-nginx's
  two one-shot setup Jobs, which Kubernetes deletes once they finish, are
  re-run); after a code change it rolls out the new version.
- **The app runs in its own namespace**, `agents-playground`, with its settings
  in a ConfigMap, as a non-root user, on a read-only filesystem, and under the
  runtime's default seccomp profile. A NetworkPolicy limits it to its own port
  inbound, and DNS and the Insights service outbound.
- **A second service beside it: Insights.** Its own image (built from
  `services/insights/` alone), Deployment, ClusterIP Service and NetworkPolicy,
  all named `sandbox-insights`, with the same security settings as the bank.
  Only the bank's pods may call it, on its one port, and it may call nothing.
  The secret the two share is a Kubernetes Secret, never written down or printed.
  With ArgoCD it comes from Git, [sealed](#the-secret-in-git); otherwise it is made at
  deploy time (Terraform's `random_password`, or a random value from
  `npm run k8s:deploy`). `npm run k8s:test` checks the
  bank's pod reaches it before any test. See the
  [Insights documentation](insights.md).
- **Two ways in.** `127.0.0.1:4273` goes straight to the app, which is what the
  tests use. `127.0.0.1:4280` is the ingress controller — ingress-nginx, kept
  unchanged in `ingress-nginx/` with its version and checksum beside it — which
  routes by hostname — add `127.0.0.1 bank.local` to your hosts file and open
  `http://bank.local:4280`, or send the name yourself with
  `curl -H "Host: bank.local" http://127.0.0.1:4280/api/bank/health/ready`. A
  new Ingress takes a few seconds to go live after the cluster is up.
- **Kubernetes** gates the rollout on the bank's own checks: startup and
  liveness probes ask `/api/bank/health/live` (the bank is running, never the
  database), and the readiness probe asks `/api/bank/health/ready` (its
  database answers and every migration ran). Traffic waits for the database,
  but a slow database never restarts the bank. One replica, because the app
  keeps its state in memory.
- **Watch it live with k9s.** `npm run k8s:k9s` opens
  [k9s](https://github.com/derailed/k9s) (a terminal screen for Kubernetes,
  free, `winget install --id Derailed.k9s --exact`) on the app's namespace and
  its pods. It finds the cluster by itself (Terraform's kubeconfig, else the
  `kind-agents-playground` context), and with no cluster yet it waits: start it
  first, then `npm run k8s:tf:full` in a second terminal, and watch the whole
  run, build to teardown. `l` shows a pod's log, `d` its details, `0` every
  namespace, `:q` quits. It never prints the kubeconfig (it holds the
  cluster's admin key).
- **The website's tests inside the cluster.** `npm run k8s:test:jobs` runs
  the website's Playwright tests (691 of them; the repo's own checks in
  `tests/e2e/infra/` are left out) inside the cluster, next to the app, as
  seven Kubernetes Jobs named like the test runner's headings:
  `tests-bank-screens`, `tests-bank-api`, `tests-planted-faults`,
  `tests-react-app`, `tests-classic-site`, `tests-agent-scenarios`,
  `tests-canary`. Three run at once, because the app has one CPU; each is a
  pod in k9s with its tests in its log, and the command ends with a PASS or
  FAIL line per part (about five and a half minutes on a PC) and each part's
  log in `.artifacts/k8s-jobs/`. The test image is built from git's own file
  list, so nothing git ignores (a `.env`, private notes) can get into it;
  its pods run as a non-root user on a read-only disk. The Jobs remove
  themselves 10 minutes after they end. `npm test`, `k8s:test` and
  `k8s:tf:full` are unchanged; this is one more way, for watching.

<p align="center">
  <img src="../assets/k8s-jobs.gif" alt="k9s showing the website's pod, then the test parts starting, finishing, one part's live log, and the seven PASS lines" width="900" />
</p>

## GitOps with ArgoCD

GitOps means Git holds what should run, and the cluster follows Git.
[ArgoCD](https://argo-cd.readthedocs.io) (free, open source) does that here. It
runs inside the cluster, compares it with `main` on GitHub, and deploys the
difference: the manifests in `k8s/`, and the exact version of the app that one line
in [`gitops/bank/kustomization.yaml`](../../gitops/bank/kustomization.yaml) names.

```mermaid
flowchart LR
  you["You merge a change"] --> git["main on GitHub<br/>what should run"]
  git --> argo{"ArgoCD:<br/>the same?"}
  argo -- "no: OutOfSync, then sync" --> cluster["The cluster<br/>what really runs"]
  cluster -- "compared again" --> argo
```

<p align="center">
  <img src="../assets/argocd.gif" alt="ArgoCD's screen: the bank Synced, someone deletes it with kubectl, ArgoCD shows OutOfSync and what is missing, one Synchronize brings it back, and the bank opens again" width="900" />
</p>

- **Its screen** is at `http://argocd.localhost:4280`, on this machine only.
  `npm run k8s:argocd` puts the first password into your clipboard; it never
  prints it. The user is `admin`.
- **Try it:** delete the bank with
  `kubectl --context kind-agents-playground delete deployment agents-playground -n agents-playground`.
  ArgoCD shows **OutOfSync** and names what is missing. Press **Sync**, then
  **Synchronize**, and the bank is back.
- **A merge deploys itself.** Syncing is automatic. A change made by hand in the
  cluster is shown and waits for you: putting it back by itself (self-heal) and
  deleting what left Git (prune) are switched off in `gitops/application.yaml`.
- **Going forward and going back are one line.** `npm run k8s:version` shows which
  version Git names and which ones are saved. With a commit after it, newer or
  older, it changes that line, and refuses a version that isn't there. After the
  merge ArgoCD downloads it and swaps the app, settings and code together; in a
  rehearsal each way took about six seconds.
- **It deploys `main`, not your working files.** `npm run k8s:tf:full` tests a change
  before the merge, and `npm run k8s:tf:local` keeps a cluster up from your own
  files. Both go around ArgoCD.
- **Pinned like everything else.** `argocd/install.yaml` is ArgoCD's own manifest,
  unchanged, with its version and SHA256 in `argocd/VERSION.md`; Kustomize lays our
  two settings over it. The weekly version check lists it for a person.
- **Only on your machine.** The canary runs the same Terraform with ArgoCD off, and
  the live bank on Render has nothing to do with it.
- **Every version is saved.** After each merge `publish-bank-images.yml` builds the
  bank's and Insights' images and puts them in GitHub's image store, named by their
  commit and never replaced. It takes under a minute, never runs on a pull request,
  and no check waits for it.
- **A failed sync tries again with the newest commit,** so a fix is not stuck behind the
  mistake it fixes. In a rehearsal the cluster was healthy 13 seconds after the fix.

### The secret in Git

Everything the app needs is in Git, and Git is public. The secret the bank and Insights
share is there **sealed**, with
[Sealed Secrets](https://github.com/bitnami-labs/sealed-secrets) (free, open source).

```mermaid
flowchart LR
  value["A new random secret"] -- "npm run k8s:seal<br/>locks it with the certificate" --> git["Git<br/>everyone sees it, nobody can read it"]
  git -- "ArgoCD" --> controller["The controller in the cluster<br/>opens it with the private key"]
  key["The private key<br/>on the owner's machine only"] --> controller
  controller --> secret["An ordinary Secret,<br/>before the bank starts"]
```

- **Two halves.** `sealed-secrets/cert.pem` only locks, and is in Git. The private key
  opens; Git ignores it, and a test on every pull request checks that it stays out.
- **A cluster rebuilt from nothing opens the same secret,** because `npm run k8s:tf:up`
  gives it that key. Without the key the command says so before it builds anything, so on
  your own machine use `npm run k8s:tf:local`, which needs none.
- **Nobody sees the value.** `npm run k8s:seal` makes it, locks it, proves that the key
  opens it, and forgets it. With `-- --new-key` it makes a new pair too.
- **The order is part of it.** Sync waves bring the namespace, then the secret, then the
  bank, which reads the secret once, when it starts.

## The canary and the bots

- **The canary**, `.github/workflows/k8s-canary.yml`, builds a cluster on a
  GitHub runner, deploys the exact commit (both images, the bank's and
  Insights'), and runs the bank canary
  (`npm run test:canary`) against it. It builds the cluster with Terraform or with the kind CLI,
  one per run: `kubernetes.provisioner` in `pipeline.config.json` is the switch,
  and a manual run can override it. It runs after every merge to `main`, because
  `kubernetes.enabled` is `true`, and on a manual dispatch.
- **Infra bots**, all free and advisory, so none of them blocks a merge:
  - `terraform-validate.yml` checks every PR that touches `terraform/`,
    `kind/` or `k8s/`: `terraform fmt`, `validate`, the guard tests in
    `terraform/tests/`, a plan, TFLint (rules in `terraform/.tflint.hcl`), and
    that the lock file still covers Windows and Linux. It builds no cluster.
    It checks `terraform-github/` the same way, minus the plan.
  - `infra-scan.yml` runs Trivy over `terraform/`, `k8s/` and both Dockerfiles
    and lists unsafe settings in the job summary. It reports, never fails.
  - Dependabot (`.github/dependabot.yml`) opens a PR when a Terraform provider
    ships a new version, once that version is 7 days old. The version lives in
    one place, `terraform/versions.tf` and the lock file; the modules only say
    `>=`, so Dependabot's two files are the whole change. The node image is not
    pinned by hand: it follows the kind inside the provider (Kubernetes 1.37 on
    `tehcyx/kind` 0.13.0).
  - Those PRs merge themselves. `dependabot-auto-merge.yml` takes only
    Dependabot's own PRs that change nothing outside `terraform/` and
    `terraform-github/`, waits for their gates, builds the real cluster with
    the new version (the Kubernetes canary on the bot's branch), then merges
    and starts the post-merge runs. It never starts a cluster canary while
    another is running, and never a second set of post-merge runs on a
    commit that already has its own. A red gate or cluster leaves the PR open
    for a person. Its dry run by hand changes nothing.
  - Every other pinned tool is checked against its own source: Playwright and
    its Docker image, Node, the npm packages, Terraform, kind, TFLint, Trivy
    and ZAP. Every Tuesday `infra-updates.yml` moves each one with its
    checksum and its partners, only to releases at least 7 days old, and
    opens a PR that merges itself the same way; on your own PC,
    `npm run infra:update` (or the `/update-infra` skill) does the same when
    you want it sooner. Majors, GitHub Actions, Prettier and
    `pr-validation.yml` are listed for a person, never changed. A test on
    every PR checks the pinned copies agree, and `/recall` pulls the result to
    your PC.
  - `neon-branch-tests.yml` gives each PR a throwaway copy of the live database
    and runs `npm run test:db` against it, then deletes the copy — on success,
    on failure, and again when the PR closes. It skips on pull requests from
    forks, which have no access to the key.
- **The repository's own settings are code too.** `terraform-github/` holds
  the ruleset that protects `main` — a pull request, a green `Pre-Merge Gate`,
  no deleting or force-pushing, nobody exempt — plus the labels, the
  description and topics, and which merge buttons exist. Terraform adopted
  them with import blocks instead of recreating them, so the first plan read
  12 to import and nothing to create or destroy. The state lives in HCP
  Terraform; Terraform itself runs on your machine with a token scoped to this
  one repository, never in CI. Guard tests refuse a plan that drops the gate,
  adds a bypass or removes the `ai-reviewed` label, and `prevent_destroy` turns
  a destroy of the repository or the ruleset into an error.

```bash
npm run k8s:tf:full      # build the cluster from your own files, run the whole suite, tear it down
npm run k8s:tf:up        # the cluster with ArgoCD, which deploys the version main names
npm run k8s:tf:local     # a cluster from your own files, code and manifests, without ArgoCD
npm run k8s:version      # the version Git names, and the saved ones; add a commit to change it
npm run k8s:seal         # a new secret for the bank and Insights, sealed for Git
npm run k8s:argocd       # ArgoCD's address, and its first password in your clipboard
npm run k8s:test         # the bank canary against the cluster
npm run k8s:test:full    # the whole suite against the cluster
npm run k8s:k9s          # watch the cluster live in k9s (waits for it if it isn't up)
npm run k8s:test:jobs    # the website's tests inside the cluster, as seven Jobs
npm run k8s:tf:check     # format, validity and the guard tests, no cluster
npm run k8s:tf:down      # delete the cluster and the app image
npm run github:tf:check  # format, validity and the guard tests for the GitHub settings
npm run github:tf:plan   # what Terraform would change on GitHub; the first plan only imports
npm run github:tf:apply  # make GitHub match the file, after you type yes
```

Needs Docker, kind, kubectl and Terraform 1.16+ (`winget install Hashicorp.Terraform`);
k9s for `k8s:k9s` (`winget install --id Derailed.k9s --exact`). A new cluster
downloads ArgoCD's images, about 320 MB, and with `k8s:tf:up` the app's, about
340 MB. The first
`k8s:test:jobs` builds the Playwright image once (4.22 GB, kept as a cache).
The GitHub settings need only Terraform, an HCP Terraform login and a
fine-grained token in `TF_VAR_github_token`.
Design and trade-offs: **[`docs/kubernetes-canary-plan.md`](../kubernetes-canary-plan.md)**.
