output "url" {
  description = "Where the app answers on the host, via the kind port mapping and the NodePort Service."
  value       = "http://${lookup(local.port_mapping, "listenAddress", "127.0.0.1")}:${local.port_mapping.hostPort}"
}

output "image" {
  description = "The image the Deployment runs, built on this machine. Empty with ArgoCD: Git names the version (gitops/bank/kustomization.yaml)."
  value       = var.argocd ? null : local.image
}

output "insights_image" {
  description = "The image the Insights service's Deployment runs, built on this machine. Empty with ArgoCD, like image."
  value       = var.argocd ? null : local.insights_image
}

output "kube_context" {
  description = "The kubectl context for this cluster."
  value       = "kind-${module.cluster.name}"
}

output "argocd_url" {
  description = "Where ArgoCD's screen answers in the browser, when it is installed (var.argocd). npm run k8s:argocd gives the first password."
  value       = var.argocd ? "http://${local.argocd_host}:${local.front_door_port}" : null
}
