# Sealed Secrets: the controller that opens the secrets Git holds locked. Its files
# are in sealed-secrets/ at the root of the repository (sealed-secrets/VERSION.md).
#
# Applied with kubectl, like modules/argocd and for its reasons. The key goes in
# before the controller, which would otherwise make one of its own that opens
# nothing in Git. kubectl reads the key from its file: it never passes through
# Terraform, so it is in no plan, no log and no state.

variable "folder" {
  description = "The folder kubectl applies (sealed-secrets/, with its kustomization.yaml), relative to terraform/."
  type        = string
}

variable "files_hash" {
  description = "A hash of that folder's files, so a new version or a changed setting is applied again."
  type        = string
}

variable "key_file" {
  description = "The private key, as a Kubernetes manifest, relative to terraform/. Git ignores it."
  type        = string
}

variable "cluster_id" {
  description = "The cluster's id, so a new cluster gets the key and the controller too."
  type        = string
}

variable "kubeconfig_path" {
  description = "The admin kubeconfig kubectl uses."
  type        = string
}

resource "terraform_data" "key" {
  # The certificate is in files_hash, so a new key is given to a cluster that is up.
  triggers_replace = [var.cluster_id, var.files_hash]

  provisioner "local-exec" {
    environment = {
      KUBECONFIG = var.kubeconfig_path
    }

    # --server-side: an ordinary apply would write the whole key a second time,
    # into an annotation.
    command = "kubectl apply --server-side --force-conflicts -f ${var.key_file}"
  }
}

resource "terraform_data" "controller" {
  triggers_replace = [terraform_data.key.id]

  provisioner "local-exec" {
    environment = {
      KUBECONFIG = var.kubeconfig_path
    }

    command = "kubectl apply --server-side --force-conflicts -k ${var.folder}"
  }

  provisioner "local-exec" {
    environment = {
      KUBECONFIG = var.kubeconfig_path
    }

    command = "kubectl rollout status deployment/sealed-secrets-controller --namespace kube-system --timeout=300s"
  }
}
