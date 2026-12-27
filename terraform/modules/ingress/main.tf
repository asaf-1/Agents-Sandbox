# Traefik: the front door. traefik/deploy.yaml is ours (its version note says
# where the settings come from). It is seven objects in one file, so it is split
# into documents and applied one by one, the namespace first.
#
# Not part of k8s/: that folder is this app's manifests, every one of which
# lives in the agents-playground namespace and is applied as a numbered unit.
# This is a program of the cluster, in a namespace of its own.

# Only a lower bound: the exact version is pinned once, in terraform/versions.tf
# and the lock file, so a Dependabot bump has no second copy to miss.
terraform {
  required_providers {
    kubectl = {
      source  = "alekc/kubectl"
      version = ">= 2.4"
    }
  }
}

variable "manifest" {
  description = "Traefik's manifest, as text (the root reads the file)."
  type        = string
}

variable "source_name" {
  description = "Where the manifest came from, for error messages."
  type        = string
}

variable "cluster_id" {
  description = "The cluster's id, so the readiness wait re-runs on a new cluster."
  type        = string
}

variable "kubeconfig_path" {
  description = "The admin kubeconfig the readiness wait uses with kubectl."
  type        = string
}

data "kubectl_file_documents" "traefik" {
  content = var.manifest
}

locals {
  # The file's own namespace. kubectl_manifest resources are applied in
  # PARALLEL, so without splitting this out the objects inside it race the
  # namespace they live in and lose: the canary failed on 2026-10-17 with
  # `namespaces "..." not found` on five objects, while others in the same
  # apply succeeded.
  namespace_key = "/api/v1/namespaces/traefik"

  namespace = {
    for path, body in data.kubectl_file_documents.traefik.manifests :
    path => body if path == local.namespace_key
  }

  rest = {
    for path, body in data.kubectl_file_documents.traefik.manifests :
    path => body if path != local.namespace_key
  }
}

resource "kubectl_manifest" "traefik_namespace" {
  for_each = local.namespace

  yaml_body = each.value

  lifecycle {
    # If the namespace is ever renamed or removed there, this map is empty,
    # every object below races again, and the failure reads as a broken cluster
    # rather than a changed file.
    precondition {
      condition     = length(local.namespace) == 1
      error_message = "${var.source_name} no longer contains exactly one document at ${local.namespace_key}. Everything else in that file lives in that namespace and must be applied after it."
    }
  }
}

resource "kubectl_manifest" "traefik" {
  for_each = local.rest

  yaml_body = each.value

  # Room for the image to arrive on a cold cluster.
  timeouts {
    create = "5m"
    update = "5m"
  }

  depends_on = [kubectl_manifest.traefik_namespace]
}

# The objects above are "created" the moment the API accepts them, and Terraform
# can't see whether the program behind them runs. So the wait is explicit: the
# apply ends with a front door that answers, or fails here.
resource "terraform_data" "traefik_ready" {
  triggers_replace = [var.cluster_id, data.kubectl_file_documents.traefik.id]

  provisioner "local-exec" {
    environment = {
      KUBECONFIG = var.kubeconfig_path
    }

    command = "kubectl rollout status deployment/traefik --namespace traefik --timeout=300s"
  }

  depends_on = [kubectl_manifest.traefik]
}
