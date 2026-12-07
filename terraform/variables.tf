variable "image_tag" {
  description = "Tag of the agents-playground image to deploy. The image must already exist in the local Docker engine: npm run k8s:tf:up builds it and passes a tag derived from its content."
  type        = string
  default     = "local"

  # The tag is interpolated into a local-exec command in modules/cluster, so
  # anything beyond Docker's own tag grammar is refused rather than run by a
  # shell.
  validation {
    condition     = can(regex("^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$", var.image_tag))
    error_message = "image_tag must be a valid Docker tag: letters, digits, '_', '.' and '-', at most 128 characters, not starting with '.' or '-'."
  }
}

variable "insights_image_tag" {
  description = "Tag of the sandbox-insights image (services/insights) to deploy. The image must already exist in the local Docker engine: npm run k8s:tf:up builds it and passes a tag derived from its content."
  type        = string
  default     = "local"

  # Interpolated into a local-exec command in modules/cluster like image_tag,
  # so it is held to the same grammar.
  validation {
    condition     = can(regex("^[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}$", var.insights_image_tag))
    error_message = "insights_image_tag must be a valid Docker tag: letters, digits, '_', '.' and '-', at most 128 characters, not starting with '.' or '-'."
  }
}

# These two are the only inputs. The files the root reads - kind/kind-config.yaml,
# k8s/, ingress-nginx/deploy.yaml - are fixed paths in main.tf. They used to be
# variables so terraform/tests/ could hand the guards a deliberately broken
# copy; since the split into modules the tests hand the broken copy to the
# module itself, and nothing sets them any more.
