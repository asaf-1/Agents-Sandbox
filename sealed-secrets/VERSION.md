# Sealed Secrets, vendored

`controller.yaml` is **not our file**. It is the official manifest of the Sealed
Secrets controller, copied in unchanged. The controller runs in the cluster and
turns a sealed secret from Git into an ordinary Kubernetes Secret; nothing else can
open it.

| What        | Value                                                                                      |
| ----------- | ------------------------------------------------------------------------------------------ |
| Version     | `v0.41.2`, released 2026-10-26                                                             |
| Source      | `https://github.com/bitnami-labs/sealed-secrets/releases/download/v0.41.2/controller.yaml` |
| SHA256      | `5973b18ef77ae91e464bac62542a12c48844a08da69d80e45a8fc7f0d67fe205`                         |
| Vendored on | 2026-12-27                                                                                 |

## Our own files next to it

- `kustomization.yaml` lays our two settings over the controller.
- `cert.pem` is the public half of the key. Anyone may have it: it can only lock.

The private half, which opens, is in `gitops/.sealing-key/` on the owner's machine.
Git ignores it, and `npm run k8s:tf:up` gives it to each new cluster. Without it a
cluster cannot open the secret in Git; `npm run k8s:tf:local` needs no key.

`npm run k8s:seal` writes a new secret, locked, into `gitops/bank/`.

## Updating it

1. Pick a release at least 7 days old from
   `gh release list -R bitnami-labs/sealed-secrets` (the ones named `v…`; `helm-…` is
   the chart).
2. Download its `controller.yaml` to a scratch folder and compare its SHA256 with the
   digest GitHub shows for it.
3. Copy it here, and record its version and SHA256 above.
4. Move `KUBESEAL` in `scripts/seal-secret.js` to the same version, with the SHA256 of
   each `kubeseal-…tar.gz` from the release's checksums file.
5. `npm run k8s:tf:up`, then `npm run k8s:test`: the bank reaches Insights only with
   the opened secret.
