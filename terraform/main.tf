# The root: reads the repo's files and hands them to six modules.
#
#   modules/cluster  the kind cluster and the image load onto its node
#   modules/ingress  ingress-nginx, the front door, applied namespace-first
#   modules/argocd   ArgoCD, only when var.argocd says so
#   modules/app      every manifest in k8s/, namespace and ConfigMap first
#   modules/sealed-secrets  with ArgoCD: opens the secrets Git holds locked
#   modules/gitops   with ArgoCD: the bank comes from Git, not from modules/app
#
# Everything that touches the filesystem stays here - yamldecode, fileset,
# file, the in-memory rewrite of the Deployment - so the modules take plain
# values and can be read, and tested, without knowing the repo layout. The
# modules keep every resource name the root used to hold; moved.tf tells
# Terraform where each one went, so a cluster built before the split is picked
# up as-is. On a managed cluster (EKS, GKE, AKS) only modules/cluster changes.

locals {
  # What the root reads, relative to terraform/. The guards that check these
  # files live in the modules, and terraform/tests/ hands the modules broken
  # copies directly, so nothing ever needs to point the root elsewhere.
  kind_config_path   = "../kind/kind-config.yaml"
  k8s_dir            = "../k8s"
  ingress_nginx_path = "../ingress-nginx/deploy.yaml" # see ingress-nginx/VERSION.md

  # ArgoCD's folder. The hash covers every file kubectl applies from it, so a
  # new version or a changed setting is applied again, and nothing else is.
  argocd_dir   = "../argocd" # see argocd/VERSION.md
  argocd_files = fileset("${path.module}/${local.argocd_dir}", "*.yaml")
  argocd_hash = sha1(join("", [
    for name in sort(tolist(local.argocd_files)) :
    "${name}:${filesha1("${path.module}/${local.argocd_dir}/${name}")}"
  ]))

  # The controller that opens the secrets in Git, and the private key it needs.
  # Git ignores the key; scripts/k8s-tf.js checks that it is there.
  sealed_dir   = "../sealed-secrets" # see sealed-secrets/VERSION.md
  sealed_files = setunion(fileset("${path.module}/${local.sealed_dir}", "*.yaml"), ["cert.pem"])
  sealed_hash = sha1(join("", [
    for name in sort(tolist(local.sealed_files)) :
    "${name}:${filesha1("${path.module}/${local.sealed_dir}/${name}")}"
  ]))
  sealing_key = "../gitops/.sealing-key/key.json"

  # The object that tells ArgoCD which Git folder to keep the cluster equal to.
  application_file   = file("${path.module}/../gitops/application.yaml")
  application_source = yamldecode(local.application_file)

  # The GitHub canary tests a commit the moment it is merged. Git still names an older
  # version then, and that commit's images are not in the store yet. So ArgoCD is
  # told, and nothing else is changed: read this commit, use its images (they are on
  # the node already), and leave out the sealed secret, which only the owner's
  # machine can open. Terraform makes a random one for that cluster instead.
  from_commit = var.argocd && var.argocd_commit != ""
  gitops_application = !local.from_commit ? local.application_file : yamlencode(merge(local.application_source, {
    spec = merge(local.application_source.spec, {
      source = merge(local.application_source.spec.source, {
        targetRevision = var.argocd_commit
        kustomize = {
          images = [for name, store in local.store_images : "${name}=${store}:${var.argocd_commit}"]
          patches = [{
            patch = yamlencode({
              apiVersion = "bitnami.com/v1alpha1"
              kind       = "SealedSecret"
              metadata   = { name = "sandbox-insights-secret", namespace = local.namespace }
              "$patch"   = "delete"
            })
          }]
        }
      })
    })
  }))

  # Each image's name in k8s/ and its name in GitHub's store, from the file that
  # says so.
  store_images = { for i in yamldecode(file("${path.module}/../gitops/bank/kustomization.yaml")).images : i.name => i.newName }

  # What that object, and the second cluster's (npm run k8s:staging:up), may touch.
  gitops_project = file("${path.module}/../gitops/project.yaml")

  # Where its screen answers: the name in its Ingress, on the host port that
  # publishes the front door (the ingress controller's port 80).
  argocd_host     = yamldecode(file("${path.module}/${local.argocd_dir}/ingress.yaml")).spec.rules[0].host
  front_door_port = [for m in local.kind_config.nodes[0].extraPortMappings : m.hostPort if m.containerPort == 80][0]

  # kind/kind-config.yaml stays the single source for the cluster shape.
  # npm run k8s:up reads it with the kind CLI, and this reads the same file, so
  # the two paths cannot drift apart.
  kind_config = yamldecode(file("${path.module}/${local.kind_config_path}"))

  image = local.from_commit ? "${local.store_images["agents-playground"]}:${var.argocd_commit}" : "agents-playground:${var.image_tag}"

  # Every *.yaml in k8s/ is applied, rather than a list of filenames kept in
  # step with this file by hand. Drop a manifest in and the Terraform path, the
  # CLI path and the canary all pick it up; nothing here needs editing.
  manifest_dir   = "${path.module}/${local.k8s_dir}"
  manifest_names = fileset(local.manifest_dir, "*.yaml")

  # The one file whose content is not applied as written: its image tag is
  # swapped in memory below.
  deployment_name   = "20-deployment.yaml"
  deployment_source = file("${local.manifest_dir}/${local.deployment_name}")
  source_image_line = "image: agents-playground:local"

  # The manifest names agents-playground:local, as npm run k8s:deploy expects.
  # The tag is swapped in memory, exactly as k8s-canary.yml does with sed, so
  # the file on disk is applied unchanged apart from that one value.
  deployment_yaml = replace(
    replace(local.deployment_source, local.source_image_line, "image: ${local.image}"),
    local.source_config_line,
    "agents-playground/config-checksum: \"${local.config_checksum}\""
  )

  # The Insights service's Deployment gets the same swap for its own image
  # (services/insights). It reads no ConfigMap, so it has no checksum.
  insights_image             = local.from_commit ? "${local.store_images["sandbox-insights"]}:${var.argocd_commit}" : "sandbox-insights:${var.insights_image_tag}"
  insights_deployment_name   = "25-insights-deployment.yaml"
  insights_deployment_source = file("${local.manifest_dir}/${local.insights_deployment_name}")
  insights_source_image_line = "image: sandbox-insights:local"
  insights_deployment_yaml   = replace(local.insights_deployment_source, local.insights_source_image_line, "image: ${local.insights_image}")

  # The namespace k8s/00-namespace.yaml creates, for the one object made here
  # rather than read from k8s/: the Secret the bank and the service share.
  namespace = yamldecode(file("${local.manifest_dir}/00-namespace.yaml")).metadata.name

  # Applied before everything else, because other manifests refer to them and
  # kubectl_manifest resources are otherwise applied in parallel. Without the
  # split a Deployment can reach the cluster before the namespace it names
  # exists, or before the ConfigMap it reads its settings from.
  # The numeric prefixes are the ordering for tools that just read the folder:
  # `kubectl apply -f k8s/` applies files in alphabetical order, so without
  # them the Deployment reaches the cluster before the namespace it declares.
  # Terraform does not rely on the names - it applies these two first and the
  # rest afterwards - but one order for every path is easier to trust.
  first_names = ["00-namespace.yaml", "10-configmap.yaml"]

  config_name   = "10-configmap.yaml"
  config_source = contains(local.manifest_names, local.config_name) ? file("${local.manifest_dir}/${local.config_name}") : ""

  # Kubernetes does not restart anything when a ConfigMap changes, so a
  # settings-only change would update the object and leave the running pods on
  # their old values. Putting a hash of the file in the pod template makes it a
  # real rollout. Any stable hash does; sha1 keeps the annotation short.
  source_config_line = "agents-playground/config-checksum: \"rewritten-by-terraform\""
  config_checksum    = sha1(local.config_source)

  # name => body, the two deployments rewritten and everything else as written.
  manifests = {
    for name in local.manifest_names :
    name => (
      name == local.deployment_name ? local.deployment_yaml :
      name == local.insights_deployment_name ? local.insights_deployment_yaml :
      file("${local.manifest_dir}/${name}")
    )
    if !contains(local.first_names, name)
  }

  first_manifests = {
    for name in local.manifest_names :
    name => file("${local.manifest_dir}/${name}")
    if contains(local.first_names, name)
  }

  # There is more than one mapping now - the app's NodePort and the ingress
  # controller's port 80 - so the app's is found by matching the nodePort the
  # Service actually publishes, rather than by position. The Service stays the
  # one place that number is written.
  service_name  = "30-service.yaml"
  app_node_port = yamldecode(file("${local.manifest_dir}/${local.service_name}")).spec.ports[0].nodePort
  port_mapping  = [for m in local.kind_config.nodes[0].extraPortMappings : m if m.containerPort == local.app_node_port][0]
}

module "cluster" {
  source = "./modules/cluster"

  kind_config    = local.kind_config
  image          = local.image
  insights_image = local.insights_image

  # With ArgoCD the node downloads the version Git names (gitops/bank/), so
  # there is nothing to build here and nothing to load. The canary's commit is not
  # in the store yet: its images are built there and loaded.
  load_images = !var.argocd || local.from_commit
}

provider "kubectl" {
  # Credentials come straight from the cluster module, not ~/.kube/config, so
  # the deploy talks to the cluster Terraform just made and nothing else. This
  # is also what orders every kubectl_manifest after the cluster: a provider
  # configured from a resource's outputs waits for that resource.
  host                   = module.cluster.endpoint
  client_certificate     = module.cluster.client_certificate
  client_key             = module.cluster.client_key
  cluster_ca_certificate = module.cluster.cluster_ca_certificate
  load_config_file       = false

  # On a first apply those four values are unknown until the cluster exists, and
  # without this the provider fails the plan with "no configuration has been
  # provided". It builds the client on first use instead.
  lazy_load = true
}

module "ingress" {
  source = "./modules/ingress"

  manifest        = file("${path.module}/${local.ingress_nginx_path}")
  source_name     = local.ingress_nginx_path
  cluster_id      = module.cluster.id
  kubeconfig_path = module.cluster.kubeconfig_path

  # No depends_on here: the module holds a data source, and a module-level
  # depends_on would defer it to apply time, leaving the for_each over its
  # documents unknown at plan. The provider block above already orders every
  # object in it after the cluster.
}

module "argocd" {
  source = "./modules/argocd"
  count  = var.argocd ? 1 : 0

  folder          = local.argocd_dir
  files_hash      = local.argocd_hash
  cluster_id      = module.cluster.id
  kubeconfig_path = module.cluster.kubeconfig_path

  # After the front door is serving, or its admission webhook rejects the
  # Ingress of ArgoCD's screen. This module has no data source, so a
  # module-level depends_on costs nothing at plan time.
  depends_on = [module.ingress]
}

module "app" {
  source = "./modules/app"

  # With ArgoCD nothing of the bank is Terraform's: the manifests and the sealed
  # secret come from Git. In the canary the secret is made here, and so is the
  # namespace it needs.
  first_manifests    = { for name, body in local.first_manifests : name => body if !var.argocd || (local.from_commit && name == "00-namespace.yaml") }
  manifests          = { for name, body in local.manifests : name => body if !var.argocd }
  make_secret        = !var.argocd || local.from_commit
  deployment_name    = local.deployment_name
  deployment_source  = local.deployment_source
  source_image_line  = local.source_image_line
  source_config_line = local.source_config_line
  config_source      = local.config_source

  insights_deployment_name   = local.insights_deployment_name
  insights_deployment_source = local.insights_deployment_source
  insights_source_image_line = local.insights_source_image_line
  namespace                  = local.namespace

  # After the image is on the node (or the Deployment asks for a tag that is
  # not there), and after the ingress controller is serving (or its admission
  # webhook rejects the Ingress). This module has no data source, so a
  # module-level depends_on costs nothing at plan time.
  depends_on = [module.cluster, module.ingress]
}

module "sealed_secrets" {
  source = "./modules/sealed-secrets"
  count  = var.argocd && !local.from_commit ? 1 : 0

  folder          = local.sealed_dir
  files_hash      = local.sealed_hash
  key_file        = local.sealing_key
  cluster_id      = module.cluster.id
  kubeconfig_path = module.cluster.kubeconfig_path
}

module "gitops" {
  source = "./modules/gitops"
  count  = var.argocd ? 1 : 0

  project     = local.gitops_project
  application = local.gitops_application

  # After ArgoCD runs (it brings the Application kind with it), and after the
  # controller that opens the sealed secret (it brings that kind).
  depends_on = [module.argocd, module.sealed_secrets, module.app]
}
