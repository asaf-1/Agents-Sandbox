# ArgoCD, vendored

`install.yaml` is **not our file**. It is the official ArgoCD install manifest,
copied in unchanged, so that the exact bytes applied are in the repository and
can be checked against the release.

| What        | Value                                                                              |
| ----------- | ---------------------------------------------------------------------------------- |
| Version     | `v3.6.7`, released 2026-12-15                                                      |
| Source      | `https://raw.githubusercontent.com/argoproj/argo-cd/v3.6.7/manifests/install.yaml` |
| SHA256      | `d66136c93d0bb5af563e5dc784dfdf1276e13a2e2dbcd559454c84ebebcfbb04`                 |
| Vendored on | 2026-12-26                                                                         |

ArgoCD 3.6 is tested by its makers on Kubernetes 1.34 to 1.37; our cluster runs
1.37.

The cluster pulls three images when it starts, about 318 MB, and they go when
the cluster is deleted. Nothing stays on the host:

- `quay.io/argoproj/argocd:v3.6.7`: 228 MB
- `ghcr.io/dexidp/dex:v2.46.0`: 51 MB
- `public.ecr.aws/docker/library/redis:8.10.1-alpine`: 39 MB

## Our own files next to it

- `kustomization.yaml` puts everything together, in the namespace `argocd`.
- `namespace.yaml` is that namespace.
- `settings.yaml` is the two settings we change.
- `ingress.yaml` opens the screen at `http://argocd.localhost:4280`.

`terraform/modules/argocd` applies the folder, and `npm run k8s:tf:up` is what
switches it on. The GitHub canary uses the same Terraform and leaves it off.

## Updating it

1. Pick a release at least 7 days old from `gh release list -R argoproj/argo-cd`,
   and check that its tested Kubernetes versions include ours.
2. Download that tag's `manifests/install.yaml` to a scratch folder, not over
   this file.
3. Check it is GitHub's own copy: `git hash-object --no-filters install.yaml`
   must equal the `sha` from
   `gh api "repos/argoproj/argo-cd/contents/manifests/install.yaml?ref=<tag>"`.
4. Record its version and SHA256 here, and read the diff.
5. `npm run k8s:tf:up`, then `npm run k8s:argocd` and sign in.

## Not scanned by Infra Scan

Trivy scans `terraform/`, `k8s/` and the Dockerfiles. This folder is left out for
the reason `ingress-nginx/` is: it is upstream's file and we do not edit it.
