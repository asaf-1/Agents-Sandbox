# ArgoCD: the program that watches Git and keeps the cluster the same as what
# Git says. Its files are in argocd/ at the root of the repository: upstream's
# manifest, vendored unchanged, with our namespace, one setting and the
# screen's address around it (argocd/VERSION.md, argocd/kustomization.yaml).
#
# Applied with one kubectl command, not object by object as modules/ingress
# does. It is the command ArgoCD's own documentation gives, and:
#   - the file is 37,000 lines, and Terraform would print every one of them on
#     each new cluster and keep them in its state;
#   - two of its three CRDs are larger than an ordinary apply can record, so it
#     needs --server-side.
# Nothing is removed on destroy, on purpose: ArgoCD lives in the cluster and
# goes with it.

variable "folder" {
  description = "The folder kubectl applies (argocd/, with its kustomization.yaml), relative to terraform/."
  type        = string
}

variable "files_hash" {
  description = "A hash of that folder's files, so a new version or a changed setting is applied again."
  type        = string
}

variable "cluster_id" {
  description = "The cluster's id, so a new cluster gets ArgoCD too."
  type        = string
}

variable "kubeconfig_path" {
  description = "The admin kubeconfig kubectl uses."
  type        = string
}

resource "terraform_data" "install" {
  triggers_replace = [var.cluster_id, var.files_hash]

  provisioner "local-exec" {
    environment = {
      KUBECONFIG = var.kubeconfig_path
    }

    # --force-conflicts: ArgoCD writes into a few of its own objects while it
    # runs, and an update must still go through (upstream's own flags).
    command = "kubectl apply --server-side --force-conflicts -k ${var.folder}"
  }
}

# "Applied" only means the API accepted the objects. This waits until every part
# of ArgoCD is really running, so that "apply complete" means the screen can be
# opened. On a new cluster most of the wait is the 318 MB of images.
resource "terraform_data" "ready" {
  triggers_replace = [terraform_data.install.id]

  provisioner "local-exec" {
    environment = {
      KUBECONFIG = var.kubeconfig_path
    }

    command = "kubectl wait --namespace argocd --for=condition=Available deployment --all --timeout=600s"
  }

  # The application controller, the part that compares the cluster with Git, is
  # a StatefulSet, which has no Available condition to wait for.
  provisioner "local-exec" {
    environment = {
      KUBECONFIG = var.kubeconfig_path
    }

    command = "kubectl rollout status statefulset/argocd-application-controller --namespace argocd --timeout=600s"
  }
}
