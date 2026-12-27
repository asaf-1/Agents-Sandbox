# Traefik, the front door

`deploy.yaml` is **our own file**, not a copy: Traefik publishes a Helm chart and
no plain manifest, and this cluster needs only the part that reads Ingresses.

| What    | Value                                                                     |
| ------- | ------------------------------------------------------------------------- |
| Version | `v3.8.3`, released 2026-12-17                                             |
| Image   | `docker.io/library/traefik`, Docker's official image                      |
| Digest  | `sha256:1b619d8d1a5b81c0669c88bb131d09e8fbf578f5105e6d4bc516121ef7db0a09` |
| Since   | 2026-12-27, in place of ingress-nginx (retired by its makers, March 2026) |

The cluster pulls the image when it starts, and it goes when the cluster is
deleted. Nothing stays on the host.

## Where the settings come from

- The options: `docs/content/reference/install-configuration/providers/kubernetes/kubernetes-ingress.md`
  in `traefik/traefik`, at the version's tag.
- The rights (ClusterRole): `traefik/templates/rbac/clusterrole.yaml` in
  `traefik/traefik-helm-chart`, only the part for `kubernetesIngress`. `configmaps`
  and `namespaces` are left out: the Ingress provider reads neither.

## Updating it

`npm run infra:report` says when a newer version is out. A person moves it:

1. Read the release notes for a change to the `kubernetesIngress` provider.
2. `docker buildx imagetools inspect docker.io/library/traefik:<version>` prints the
   digest (the first one, of the whole list, not of one platform).
3. Change the version and the digest together, in `deploy.yaml` and here.
4. `npm run k8s:tf:full` before pushing: a front door that doesn't start fails the
   cluster build. Then `npm run k8s:tf:up` and `http://argocd.localhost:4280`.
