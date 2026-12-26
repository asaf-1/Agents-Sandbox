# The app: every manifest in k8s/, applied as written, the namespace and the
# ConfigMap first. The root reads the folder and rewrites the two Deployments
# (the bank's image tag and config checksum, the Insights service's image tag);
# this module applies what it is handed, guards the rewrites, and makes the one
# object that is not in k8s/: the Secret the bank and the service share.

# Only a lower bound: the exact version is pinned once, in terraform/versions.tf
# and the lock file, so a Dependabot bump has no second copy to miss.
terraform {
  required_providers {
    kubectl = {
      source  = "alekc/kubectl"
      version = ">= 2.4"
    }
    random = {
      source  = "hashicorp/random"
      version = ">= 3.0"
    }
  }
}

variable "first_manifests" {
  description = "name => body for the manifests applied before the rest: the namespace and the ConfigMap, when present."
  type        = map(string)
}

variable "manifests" {
  description = "name => body for every other manifest in k8s/, the Deployment already rewritten."
  type        = map(string)
}

variable "deployment_name" {
  description = "The one file whose body the root rewrites."
  type        = string
}

variable "deployment_source" {
  description = "The Deployment as it is on disk, before the rewrite, for the guards."
  type        = string
}

variable "source_image_line" {
  description = "The image line the root replaces; it must exist on disk."
  type        = string
}

variable "source_config_line" {
  description = "The config-checksum placeholder the root replaces; it must exist on disk when there is a ConfigMap."
  type        = string
}

variable "config_source" {
  description = "The ConfigMap as it is on disk, or empty when there is none."
  type        = string
}

variable "insights_deployment_name" {
  description = "The Insights service's Deployment, whose image tag the root also rewrites."
  type        = string
}

variable "insights_deployment_source" {
  description = "That Deployment as it is on disk, before the rewrite, for the guard."
  type        = string
}

variable "insights_source_image_line" {
  description = "The image line the root replaces in it; it must exist on disk."
  type        = string
}

variable "namespace" {
  description = "The namespace k8s/00-namespace.yaml creates, for the Secret made here."
  type        = string
}

variable "make_secret" {
  description = "Whether to make the secret the bank and the Insights service share. Off with ArgoCD: Git holds it, sealed."
  type        = bool
  default     = true
}

# The secret the bank and the Insights service share (the bank sends it, the
# service checks it). Made here, so it is never written in this repository;
# it lives only in the state, on the machine that ran apply, and in the cluster.
# Letters and digits only, as it travels in a header.
resource "random_password" "insights_secret" {
  count = var.make_secret ? 1 : 0

  length  = 48
  special = false
}

# The Secret both Deployments read it from. After the namespace, and before
# the Deployments, so the service's pod never starts without it. yaml_body is
# sensitive in the provider, so a plan shows "(sensitive value)", never the
# secret.
resource "kubectl_manifest" "insights_secret" {
  count = var.make_secret ? 1 : 0

  yaml_body = yamlencode({
    apiVersion = "v1"
    kind       = "Secret"
    type       = "Opaque"
    metadata = {
      name      = "sandbox-insights-secret"
      namespace = var.namespace
      labels    = { app = "sandbox-insights" }
    }
    data = { secret = base64encode(random_password.insights_secret[0].result) }
  })

  depends_on = [kubectl_manifest.first]
}

# The namespace and the ConfigMap, applied before the rest. Only the ones that
# exist: the module still works with a folder that has neither.
resource "kubectl_manifest" "first" {
  for_each = var.first_manifests

  yaml_body = each.value
}

resource "kubectl_manifest" "app" {
  for_each = var.manifests

  yaml_body = each.value

  # wait_for_rollout defaults to true for a Deployment, so apply itself does
  # not finish until the readiness probe passes - the job
  # `kubectl rollout status --timeout=180s` does in the CLI path. For a kind
  # that does not roll out, such as a Service, it is a no-op.
  timeouts {
    create = "3m"
    update = "3m"
  }

  depends_on = [kubectl_manifest.first, kubectl_manifest.insights_secret]

  lifecycle {
    # An unmatched replace() would quietly deploy the :local tag, which does not
    # exist on the node, and surface minutes later as a rollout timeout. Checked
    # only for the two files that are rewritten.
    precondition {
      condition     = each.key != var.deployment_name || strcontains(var.deployment_source, var.source_image_line)
      error_message = "k8s/${var.deployment_name} no longer contains the literal '${var.source_image_line}' that terraform/main.tf rewrites."
    }

    precondition {
      condition     = each.key != var.insights_deployment_name || strcontains(var.insights_deployment_source, var.insights_source_image_line)
      error_message = "k8s/${var.insights_deployment_name} no longer contains the literal '${var.insights_source_image_line}' that terraform/main.tf rewrites."
    }

    # Without this the annotation would keep its placeholder value, a settings
    # change would not roll the pods, and the only symptom would be a setting
    # that quietly did not take effect.
    precondition {
      condition     = each.key != var.deployment_name || var.config_source == "" || strcontains(var.deployment_source, var.source_config_line)
      error_message = "k8s/${var.deployment_name} no longer contains the config-checksum placeholder that terraform/main.tf rewrites, so a ConfigMap change would not restart the pods."
    }
  }
}

# What actually reached the cluster, name => body, for terraform/tests/. A
# test can only see the root module, so the resources are exported this way
# rather than reached into.
#
# Marked sensitive because the provider marks yaml_body sensitive - a manifest
# may carry a Secret - and the mark travels with the value. Nothing in k8s/ is
# secret (the one Secret is made above and is not in these maps), but an output
# has to say so explicitly or Terraform refuses it. The tests can still read
# the bodies; they only cannot print them.
output "applied_first" {
  value     = { for name, manifest in kubectl_manifest.first : name => manifest.yaml_body }
  sensitive = true
}

output "applied" {
  value     = { for name, manifest in kubectl_manifest.app : name => manifest.yaml_body }
  sensitive = true
}
