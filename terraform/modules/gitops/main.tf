# GitOps: hands ArgoCD the one object that says "this Git folder goes into this
# cluster" (gitops/application.yaml). ArgoCD then deploys the bank and the
# Insights service from Git, in the version Git names, and Terraform applies
# neither.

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

variable "application" {
  description = "gitops/application.yaml, as text (the root reads the file)."
  type        = string
}

resource "kubectl_manifest" "application" {
  yaml_body = var.application

  # Done means the bank runs, not only that ArgoCD was told about it: ArgoCD's
  # own answer, read from the Application, that the cluster matches Git and
  # everything in it works.
  wait_for {
    field {
      key   = "status.sync.status"
      value = "Synced"
    }
    field {
      key   = "status.health.status"
      value = "Healthy"
    }
  }

  # Room for the two images: 340 MB on a new cluster.
  timeouts {
    create = "10m"
    update = "10m"
  }
}
