# Kubernetes, Terraform and the canary

[← Back to the README](../../README.md)

Sandbox Bank also runs in Kubernetes. Terraform provisions a local kind cluster, Argo CD
deploys the application from Git to it and to an optional second cluster, and a canary verifies every merge in an equivalent
cluster on a GitHub runner. No cloud account is required. The only GitHub secret is a
read-only Docker Hub token, which avoids the anonymous pull rate limit.

```mermaid
flowchart LR
  up["npm run k8s:tf:up"] --> tf["Terraform<br/>cluster, Traefik,<br/>Argo CD"]
  tf --> kind["kind cluster"]
  git["main on GitHub<br/>manifests and version"] -- "Argo CD" --> kind
  store["GitHub Container Registry<br/>commit-tagged images"] --> kind
  kind --> direct["127.0.0.1:4273<br/>the bank"]
  kind --> host["127.0.0.1:4280<br/>bank.local and<br/>argocd.localhost"]
```

- **Terraform** (`terraform/`) builds the cluster from `kind/kind-config.yaml` and
  installs the ingress controller (Traefik) and Argo CD, which deploys the manifests in `k8s/` from
  Git (see [GitOps](#gitops-with-argo-cd)). In `k8s:tf:local`, `k8s:tf:full` and the canary,
  Terraform instead builds and loads the images and applies the same manifests itself. The
  configuration consists of six modules (`cluster`, `ingress`, `argocd`, `sealed-secrets`,
  `app` and `gitops`), so that a managed cluster would replace only `cluster`. Repeated runs
  are idempotent.
- **Workload hardening.** The application runs in its own namespace, `agents-playground`, with its settings
  in a ConfigMap, as a non-root user, on a read-only filesystem, and under the
  runtime's default seccomp profile. A NetworkPolicy limits it to its own port
  inbound, and DNS and the Insights service outbound.
- **Insights microservice.** A separate image (built from
  `services/insights/` alone), Deployment, ClusterIP Service and NetworkPolicy,
  all named `sandbox-insights`, with the same security settings as the bank.
  Its network policy admits only the bank's pods, on a single port, and denies all egress.
  The two services authenticate with a shared Kubernetes Secret, which is
  [encrypted in Git](#encrypted-secrets) under Argo CD and generated at deploy time otherwise.
  `npm run k8s:test` verifies the connection between them before the tests start. See the
  [Insights documentation](insights.md).
- **Access.** `127.0.0.1:4273` exposes the application directly and is used by the tests.
  `127.0.0.1:4280` is the ingress controller, [Traefik](https://traefik.io/traefik/), which
  routes by hostname. It runs from a minimal manifest (`traefik/deploy.yaml`): the image is
  pinned by version and digest, and the container runs as non-root on a read-only filesystem
  with all capabilities dropped. It replaced ingress-nginx, which was retired upstream in
  March 2026. Add `127.0.0.1 bank.local` to the hosts
  file and open `http://bank.local:4280`, or set the header explicitly:
  `curl -H "Host: bank.local" http://127.0.0.1:4280/api/bank/health/ready`. A
  new Ingress takes a few seconds to go live after the cluster is up.
- **Health probes.** Startup and liveness probes use `/api/bank/health/live`, which is
  independent of the database. The readiness probe uses `/api/bank/health/ready`, which
  requires a responding database with all migrations applied. A slow database therefore
  delays traffic without restarting the application. The Deployment runs one replica, because
  the application keeps session state in memory.
- **Monitoring with k9s.** `npm run k8s:k9s` opens
  [k9s](https://github.com/derailed/k9s) (a terminal UI for Kubernetes, `winget install --id Derailed.k9s --exact`) on the app's namespace and
  its pods. It detects the cluster automatically, or waits for one, so a complete
  `npm run k8s:tf:full` run can be monitored from provisioning to teardown. `l` shows a pod's log, `d` its details, `0` every
  namespace, `:q` quits. It never prints the kubeconfig (it holds the
  cluster's admin key).
- **In-cluster test execution.** `npm run k8s:test:jobs` runs the application's Playwright
  suite inside the cluster (the repository's own checks in `tests/e2e/infra/` are excluded),
  as seven Kubernetes Jobs:
  `tests-bank-screens`, `tests-bank-api`, `tests-planted-faults`,
  `tests-react-app`, `tests-classic-site`, `tests-agent-scenarios`,
  `tests-canary`. Three run in parallel. The command reports a result per Job and stores the logs in
  `.artifacts/k8s-jobs/`; a run takes about five and a half minutes. The test image contains
  only files tracked by Git, and its pods run as non-root on a read-only file system. The Jobs
  are removed 10 minutes after completion.

<p align="center">
  <img src="../assets/k8s-jobs.gif" alt="k9s showing the website's pod, then the test parts starting, finishing, one part's live log, and the seven PASS lines" width="900" />
</p>

<a id="gitops-with-argocd"></a>

## GitOps with Argo CD

Git is the single source of truth for the local clusters.
[Argo CD](https://argo-cd.readthedocs.io) runs inside the first one, continuously compares the
live state with `main`, and synchronizes the difference: the manifests in `k8s/` and the
application version declared in
[`gitops/bank/kustomization.yaml`](../../gitops/bank/kustomization.yaml).

```mermaid
flowchart LR
  merge["Merge to main"] --> git["Git<br/>desired state"]
  git --> argo{"Argo CD<br/>compares"}
  argo -- "OutOfSync: synchronize" --> cluster["Cluster<br/>live state"]
  cluster -- "continuous comparison" --> argo
  manual["Manual change"] -- "reverted" --> cluster
```

<p align="center">
  <img src="../assets/argocd.gif" alt="Argo CD: the application is Synced, the Deployment is deleted manually, the event log shows the drift detected and an automated sync, and the application is Synced and Healthy again" width="900" />
</p>

### Delivery

- **Automated sync.** A merge to `main` is deployed without manual steps. Failed
  synchronizations are retried against the latest revision, so that a fix is not blocked by the
  commit it corrects.
- **Self-healing.** Drift is corrected without intervention: a resource that is modified or
  deleted manually is restored to the state declared in Git, usually within a second. A deleted
  application is serving again in about five seconds.
- **Pruning.** A resource removed from Git is removed from the cluster. Resources that never came
  from Git are left in place, and Argo CD refuses to prune an application to nothing.
- **Immutable versions.** After each merge, `publish-bank-images.yml` publishes the bank and
  Insights images to GitHub Container Registry, tagged with the commit SHA. Published versions
  are never overwritten. The workflow is not a required check and never runs on pull requests.
- **Rollback.** A single field in Git declares the deployed version. `npm run k8s:version` lists
  the available versions and updates that field after verifying that both images exist. Code and
  configuration are rolled back together. Argo CD's own rollback requires automated sync to be
  disabled first, and Git takes effect again once it is re-enabled.
- **Configuration rollouts.** Checksum annotations on the pod templates restart the workloads
  when their ConfigMap or Secret changes. A pre-commit hook maintains the checksums, and a test
  verifies them.
- **Health.** A version is Healthy only when its database responds and all migrations have been
  applied. A failed rollout is reported as Degraded after three minutes.

### Operation

- **User interface:** `http://argocd.localhost:4280`, bound to the local machine.
  `npm run k8s:argocd` copies the initial `admin` password to the clipboard without displaying
  it.
- **Demonstrating self-healing:** delete the Deployment and watch it return, in Argo CD or in k9s
  (`npm run k8s:k9s`):

  ```bash
  kubectl --context kind-agents-playground delete deployment agents-playground -n agents-playground
  ```

- **GitOps test suite:** `npm run k8s:gitops:test` runs seven tests against the running clusters
  in under a minute: manual changes, deleted resources, pruning, a failed version followed by a
  rollback, self-healing in the staging cluster, and the requests the project refuses. Each test
  provisions its own Git repository, Argo CD project, application and namespace under the same
  policies as the bank, and leaves the bank untouched. The staging test is skipped when that
  cluster is not running.
- **Testing local changes:** Argo CD deploys `main`, not the working tree. Use
  `npm run k8s:tf:full` to test local changes before a merge, or `npm run k8s:tf:local` for a
  persistent cluster built from the working tree.
- **Supply chain:** the Argo CD manifest is vendored in `argocd/` and pinned by version and
  SHA256. Kustomize applies the local configuration without modifying it.
- **Scope:** GitOps applies to the local clusters only. The post-merge canary provisions its cluster
  without Argo CD by default, and the production deployment on Render is independent of it.

### Multi-cluster delivery

A single Argo CD instance deploys to two clusters running different Kubernetes distributions:
**development** (kind) and **staging** (k3s, provisioned with [k3d](https://k3d.io)). Each
environment declares its own version in Git.

```mermaid
flowchart LR
  git["Git<br/>two overlays"] --> argo["Argo CD<br/>in the development cluster"]
  argo --> dev["Development (kind)<br/>newest version"]
  argo -- "least-privilege account, TLS" --> staging["Staging (k3s)<br/>promoted version"]
  dev -. "npm run k8s:promote" .-> staging
```

<p align="center">
  <img src="../assets/argocd-clusters.gif" alt="Argo CD lists two connected clusters; k9s shows development and staging side by side; the Deployment is deleted in staging, recreated, not ready for a moment, and healthy again while development is unaffected; then staging is promoted to the development version" width="900" />
</p>

- **Environments as overlays.** `gitops/staging/` is a Kustomize overlay of `gitops/bank/`: the same
  manifests with a separate version, two Insights replicas and no ingress. The bank keeps one
  replica in both environments, because it holds session state in memory.
- **Promotion.** `npm run k8s:promote` writes the development version to the staging overlay, and
  staging follows after the merge. `npm run k8s:promote -- <commit>` rolls staging back
  independently of development.
- **Self-healing across clusters.** Drift in staging is corrected by the Argo CD instance in the
  development cluster, under the same sync policy.
- **Project-level access control.** `gitops/project.yaml` restricts both applications to this
  repository, one namespace per cluster and the resource kinds the bank uses. Unencrypted Secrets
  and RBAC objects are refused, even if they are committed.
- **Least privilege.** Argo CD authenticates to staging with a dedicated service account
  (`k3d/argocd-access.yaml`) that can write only those resource kinds, over a verified TLS
  connection. The token is transferred between the clusters without being displayed or stored in a
  file.

| Command                    | Purpose                                                                  |
| -------------------------- | ------------------------------------------------------------------------ |
| `npm run k8s:staging:up`   | Provision staging and register it in Argo CD (after `npm run k8s:tf:up`) |
| `npm run k8s:staging:test` | Run the bank canary against staging, on `127.0.0.1:4373`                 |
| `npm run k8s:staging:k9s`  | Live view of staging in k9s                                              |
| `npm run k8s:staging:down` | Deregister and delete staging; the development cluster is unaffected     |

Staging requires k3d (`winget install --id k3d.k3d --exact`) and about 1.5 GB of additional memory.

### Encrypted secrets

The secret shared by the bank and Insights is stored in the public repository in encrypted form,
using [Sealed Secrets](https://github.com/bitnami-labs/sealed-secrets).

```mermaid
flowchart LR
  value["Generated secret"] -- "npm run k8s:seal<br/>encrypts with the certificate" --> git["Git<br/>encrypted"]
  git -- "Argo CD" --> controller["Sealed Secrets controller<br/>decrypts with the private key"]
  key["Private key<br/>stored outside Git"] --> controller
  controller --> secret["Kubernetes Secret"]
```

- **Asymmetric encryption.** The certificate in `sealed-secrets/cert.pem` only encrypts and is
  public. The private key is excluded from Git, which a test verifies on every pull request.
- **Reproducible clusters.** `npm run k8s:tf:up` and `npm run k8s:staging:up` install the existing
  private key in each new cluster, so that the committed secret remains valid. Environments without the key use
  `npm run k8s:tf:local`.
- **No exposure.** `npm run k8s:seal` generates, encrypts and verifies a new secret without
  displaying or storing its value.
- **Ordering.** Sync waves create the namespace first, then the secret, then the workloads.

## Canary and automation

- **The canary**, `.github/workflows/k8s-canary.yml`, builds a cluster on a
  GitHub runner, deploys the exact commit (both images, the bank's and
  Insights'), and runs the bank canary
  (`npm run test:canary`) against it. It provisions the cluster with Terraform, with the kind CLI, or
  with Terraform and Argo CD, one per run: `kubernetes.provisioner` in `pipeline.config.json` is the
  switch, and a manual run can override it. It runs after every merge to `main`, because
  `kubernetes.enabled` is `true`, and on a manual dispatch.
- **GitOps canary.** With the `argocd` provisioner, Argo CD deploys the exact commit from GitHub
  under the same project rules and sync policy as the local cluster, using the images built in that
  run. The run fails if any other version is deployed. The committed secret is replaced by a
  generated one, because its private key never leaves the owner's machine. A run takes 3 minutes 47
  seconds, compared with 3 minutes for the default. It is currently started manually.
- **Automated infrastructure checks.** All are advisory and do not block a merge:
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
  - Those PRs are merged automatically. `dependabot-auto-merge.yml` takes only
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
- **Repository settings as code.** `terraform-github/` holds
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
npm run k8s:tf:full      # provision from the working tree, run the full suite, tear down
npm run k8s:tf:up        # provision with Argo CD, deploying the version declared in main
npm run k8s:tf:local     # provision from the working tree, without Argo CD
npm run k8s:version      # show the version of each cluster and the available ones; pass a commit to change it
npm run k8s:staging:up   # provision the second cluster (k3s) and deploy to it with the same Argo CD
npm run k8s:promote      # promote the development version to staging
npm run k8s:gitops:test  # self-healing, pruning, rollback and access rules, against the running clusters
npm run k8s:seal         # generate and encrypt a new shared secret
npm run k8s:argocd       # Argo CD URL; copies the initial password to the clipboard
npm run k8s:test         # the bank canary against the cluster
npm run k8s:test:full    # the whole suite against the cluster
npm run k8s:k9s          # live view of the cluster in k9s
npm run k8s:test:jobs    # run the suite inside the cluster, as seven Jobs
npm run k8s:tf:check     # format, validity and the guard tests, no cluster
npm run k8s:tf:down      # delete the cluster and the app image
npm run github:tf:check  # format, validity and the guard tests for the GitHub settings
npm run github:tf:plan   # what Terraform would change on GitHub; the first plan only imports
npm run github:tf:apply  # make GitHub match the file, after you type yes
```

Needs Docker, kind, kubectl and Terraform 1.16+ (`winget install Hashicorp.Terraform`);
k9s for `k8s:k9s` (`winget install --id Derailed.k9s --exact`), and k3d for the staging cluster. A new cluster downloads the Argo CD images (about 320 MB) and, with
`k8s:tf:up`, the application images (about 340 MB). The first
`k8s:test:jobs` builds the Playwright image once (4.22 GB, kept as a cache).
The GitHub settings need only Terraform, an HCP Terraform login and a
fine-grained token in `TF_VAR_github_token`.
Design and trade-offs: **[`docs/kubernetes-canary-plan.md`](../kubernetes-canary-plan.md)**.
