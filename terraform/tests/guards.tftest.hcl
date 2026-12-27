# Tests for the guards in main.tf and modules/, run by `terraform test` (and by
# npm run k8s:tf:check and the PR check).
#
# Why these exist: fmt, validate and TFLint read the code, and a plan on the
# real files proves the guards PASS today. Neither shows that a guard would
# still FAIL on a bad file - and a guard that has quietly stopped guarding looks
# exactly like a guard that is working.
#
# Nothing here builds anything. Both providers are mocked, so no cluster, no
# Docker, no registry and no network are involved, and every run is
# `command = plan`, which is where preconditions and variable validation are
# evaluated - and which also means the local-exec image load never executes.

mock_provider "kind" {}
mock_provider "kubectl" {}
mock_provider "random" {}

# The real files, unchanged: the guards must stay quiet, and the values the rest
# of the repo depends on must come out as expected.
run "the_real_files_plan_cleanly" {
  command = plan

  variables {
    image_tag          = "abc123def456"
    insights_image_tag = "fed654cba321"
  }

  assert {
    condition     = output.insights_image == "sandbox-insights:fed654cba321"
    error_message = "The Insights image output no longer carries the tag it was given: ${output.insights_image}."
  }

  assert {
    # 4273, not 4173. kind/kind-config.yaml explains at length why the cluster
    # must not take the port Playwright and npm run dev use; this pins it, so
    # an edit that moves the port has to come here and say so deliberately.
    condition     = output.url == "http://127.0.0.1:4273"
    error_message = "The cluster URL changed. Expected http://127.0.0.1:4273, got ${output.url}."
  }

  assert {
    condition     = output.image == "agents-playground:abc123def456"
    error_message = "The image output no longer carries the tag it was given: ${output.image}."
  }

  assert {
    condition     = output.kube_context == "kind-agents-playground"
    error_message = "The kubectl context changed: ${output.kube_context}."
  }
}

# The in-memory tag swap is the one edit Terraform makes to a manifest. If it
# ever stopped happening, the Deployment would ask the node for a tag that was
# never loaded onto it.
run "the_deployment_gets_the_tag_it_was_given" {
  command = plan

  variables {
    image_tag = "0123456789ab"
  }

  assert {
    condition     = strcontains(module.app.applied["20-deployment.yaml"], "image: agents-playground:0123456789ab")
    error_message = "The Deployment was not rewritten to the built image tag."
  }

  assert {
    condition     = !strcontains(module.app.applied["20-deployment.yaml"], "image: agents-playground:local")
    error_message = "The Deployment still carries the :local tag, which exists on no node."
  }
}

# The same swap for the Insights service's own image.
run "the_insights_deployment_gets_the_tag_it_was_given" {
  command = plan

  variables {
    insights_image_tag = "ba9876543210"
  }

  assert {
    condition     = strcontains(module.app.applied["25-insights-deployment.yaml"], "image: sandbox-insights:ba9876543210")
    error_message = "The Insights Deployment was not rewritten to the built image tag."
  }

  assert {
    condition     = !strcontains(module.app.applied["25-insights-deployment.yaml"], "image: sandbox-insights:local")
    error_message = "The Insights Deployment still carries the :local tag, which exists on no node."
  }
}

# image_tag reaches a shell: modules/cluster interpolates it into the
# `kind load` local-exec command. The validation is what keeps that from being an injection
# point, so it is worth a test of its own.
run "a_shell_unsafe_image_tag_is_refused" {
  command = plan

  variables {
    image_tag = "ok; rm -rf /"
  }

  expect_failures = [var.image_tag]
}

run "an_empty_image_tag_is_refused" {
  command = plan

  variables {
    image_tag = ""
  }

  expect_failures = [var.image_tag]
}

# The Insights tag reaches the same kind of shell command.
run "a_shell_unsafe_insights_image_tag_is_refused" {
  command = plan

  variables {
    insights_image_tag = "ok; rm -rf /"
  }

  expect_failures = [var.insights_image_tag]
}

# The guards in the modules, each handed a file that breaks exactly one of
# them. The fixtures live in tests/fixtures/ and are described in their headers.
#
# A run can only expect a failure from the module it plans, and a child
# module's resources are out of reach from the root, so each of these runs
# points `module` at the module that holds the guard and hands it the broken
# file the way main.tf would. The fixture paths are relative to terraform/,
# which is where `terraform -chdir=terraform test` runs.
run "an_unmapped_top_level_field_is_refused" {
  command = plan

  module {
    source = "./modules/cluster"
  }

  variables {
    kind_config    = yamldecode(file("tests/fixtures/kind-unmapped-top-level.yaml"))
    image          = "agents-playground:test"
    insights_image = "sandbox-insights:test"
  }

  expect_failures = [kind_cluster.this]
}

run "an_unmapped_node_field_is_refused" {
  command = plan

  module {
    source = "./modules/cluster"
  }

  variables {
    kind_config    = yamldecode(file("tests/fixtures/kind-unmapped-node-field.yaml"))
    image          = "agents-playground:test"
    insights_image = "sandbox-insights:test"
  }

  expect_failures = [kind_cluster.this]
}

run "a_deployment_without_the_rewritten_line_is_refused" {
  command = plan

  module {
    source = "./modules/app"
  }

  variables {
    first_manifests            = {}
    manifests                  = { "20-deployment.yaml" = file("tests/fixtures/k8s-no-image-line/20-deployment.yaml") }
    deployment_name            = "20-deployment.yaml"
    deployment_source          = file("tests/fixtures/k8s-no-image-line/20-deployment.yaml")
    source_image_line          = "image: agents-playground:local"
    source_config_line         = "agents-playground/config-checksum: \"rewritten-by-terraform\""
    config_source              = ""
    insights_deployment_name   = "25-insights-deployment.yaml"
    insights_deployment_source = "image: sandbox-insights:local\n"
    insights_source_image_line = "image: sandbox-insights:local"
    namespace                  = "agents-playground"
  }

  expect_failures = [kubectl_manifest.app]
}

# The same guard on the Insights service's Deployment: the bank's is fine, the
# service's has lost the line its tag swap needs.
run "an_insights_deployment_without_the_rewritten_line_is_refused" {
  command = plan

  module {
    source = "./modules/app"
  }

  variables {
    first_manifests            = {}
    manifests                  = { "25-insights-deployment.yaml" = "image: sandbox-insights:latest\n" }
    deployment_name            = "20-deployment.yaml"
    deployment_source          = "image: agents-playground:local\n"
    source_image_line          = "image: agents-playground:local"
    source_config_line         = "agents-playground/config-checksum: \"rewritten-by-terraform\""
    config_source              = ""
    insights_deployment_name   = "25-insights-deployment.yaml"
    insights_deployment_source = "image: sandbox-insights:latest\n"
    insights_source_image_line = "image: sandbox-insights:local"
    namespace                  = "agents-playground"
  }

  expect_failures = [kubectl_manifest.app]
}

# The other guard on the same resource: the placeholder the config checksum
# replaces. It had no failing test before the split, because the root could
# only be handed a whole folder of fixtures; the module takes the strings
# directly, so a Deployment with the image line but no placeholder is one
# line here.
run "a_deployment_without_the_checksum_placeholder_is_refused" {
  command = plan

  module {
    source = "./modules/app"
  }

  variables {
    first_manifests            = { "10-configmap.yaml" = "kind: ConfigMap\n" }
    manifests                  = { "20-deployment.yaml" = "image: agents-playground:local\n" }
    deployment_name            = "20-deployment.yaml"
    deployment_source          = "image: agents-playground:local\n"
    source_image_line          = "image: agents-playground:local"
    source_config_line         = "agents-playground/config-checksum: \"rewritten-by-terraform\""
    config_source              = "kind: ConfigMap\n"
    insights_deployment_name   = "25-insights-deployment.yaml"
    insights_deployment_source = "image: sandbox-insights:local\n"
    insights_source_image_line = "image: sandbox-insights:local"
    namespace                  = "agents-playground"
  }

  expect_failures = [kubectl_manifest.app]
}

# The namespace is applied separately and before everything else, and every
# other manifest has to declare itself inside it. A manifest without the line
# would be created in `default`, where none of the scripts, none of the canary
# steps and none of the later network rules would look for it.
run "the_namespace_is_applied_first_and_everything_is_in_it" {
  command = plan

  assert {
    condition     = contains(keys(module.app.applied_first), "00-namespace.yaml")
    error_message = "k8s/00-namespace.yaml is not being applied."
  }

  assert {
    condition     = !contains(keys(module.app.applied), "00-namespace.yaml")
    error_message = "namespace.yaml must be applied on its own, before the rest, not alongside them."
  }

  assert {
    condition     = alltrue([for body in values(module.app.applied) : strcontains(body, "namespace: agents-playground")])
    error_message = "A manifest in k8s/ does not declare 'namespace: agents-playground', so it would be created in the default namespace."
  }
}

# The settings live in k8s/10-configmap.yaml and reach the container through
# envFrom. Two things have to hold: the ConfigMap is created before the
# Deployment that reads it, and a change to it actually restarts the pods.
run "the_configmap_is_applied_first_and_a_change_restarts_the_pods" {
  command = plan

  assert {
    condition     = contains(keys(module.app.applied_first), "10-configmap.yaml")
    error_message = "k8s/10-configmap.yaml is not applied before the Deployment, so a pod can start before the settings it reads exist."
  }

  assert {
    condition     = !contains(keys(module.app.applied), "10-configmap.yaml")
    error_message = "configmap.yaml must be applied before the rest, not alongside them."
  }

  assert {
    condition     = strcontains(module.app.applied["20-deployment.yaml"], "configMapRef")
    error_message = "The Deployment no longer reads its settings from the ConfigMap."
  }

  # The placeholder must be gone and a real hash in its place, or a settings
  # change would leave the running pods on their old values with nothing to
  # show for it.
  assert {
    condition     = !strcontains(module.app.applied["20-deployment.yaml"], "rewritten-by-terraform")
    error_message = "The config-checksum placeholder was not replaced, so changing a setting would not restart the pods."
  }

  assert {
    condition     = strcontains(module.app.applied["20-deployment.yaml"], "agents-playground/config-checksum: \"${sha1(file("${path.module}/../k8s/10-configmap.yaml"))}\"")
    error_message = "The config-checksum annotation does not match the current k8s/10-configmap.yaml."
  }
}

# The two settings that make a break-in less useful: not root, and nothing
# writable. They are easy to drop by accident while editing a manifest, and
# nothing fails when they go - the app runs exactly the same, just less safely.
# Trivy reports them as HIGH, but Infra Scan is report-only, so this is what
# actually holds them in place.
run "the_container_is_not_root_and_cannot_write_to_itself" {
  command = plan

  assert {
    condition     = strcontains(module.app.applied["20-deployment.yaml"], "runAsNonRoot: true")
    error_message = "The container no longer declares runAsNonRoot, so it may run as administrator inside the pod."
  }

  assert {
    condition     = strcontains(module.app.applied["20-deployment.yaml"], "readOnlyRootFilesystem: true")
    error_message = "The container can write to its own filesystem again, which is the step an attacker needs after getting in."
  }

  assert {
    condition     = strcontains(module.app.applied["20-deployment.yaml"], "allowPrivilegeEscalation: false")
    error_message = "The container can escalate privileges again."
  }

  assert {
    condition     = strcontains(module.app.applied["20-deployment.yaml"], "type: RuntimeDefault")
    error_message = "The container no longer sets a seccomp profile, so it may ask the kernel for anything."
  }
}

# The traffic rules. Verified enforced on this cluster on 2026-10-17 - a
# deny-everything rule really did stop a second pod reaching the app - so these
# are not decoration. The half people forget is Egress: a policy that names
# only Ingress leaves outbound traffic wide open.
run "the_traffic_rules_cover_both_directions" {
  command = plan

  assert {
    condition     = contains(keys(module.app.applied), "40-networkpolicy.yaml")
    error_message = "The NetworkPolicy is not being applied."
  }

  assert {
    condition     = strcontains(module.app.applied["40-networkpolicy.yaml"], "- Ingress")
    error_message = "The NetworkPolicy does not restrict inbound traffic."
  }

  assert {
    condition     = strcontains(module.app.applied["40-networkpolicy.yaml"], "- Egress")
    error_message = "The NetworkPolicy names no Egress, so the app's outbound traffic is unrestricted - the half that is usually forgotten."
  }

  # The port the app serves has to stay open, or the pod never passes its
  # probes and the failure looks like a broken app rather than a rule.
  assert {
    condition     = strcontains(module.app.applied["40-networkpolicy.yaml"], "port: 4173")
    error_message = "The NetworkPolicy no longer allows traffic to port 4173, so the probes and the NodePort cannot reach the app."
  }

  # The bank's one way out besides DNS: the Insights service's pods, on 4175.
  # Read as YAML, so a comment naming the label cannot pass for the rule.
  assert {
    condition = anytrue([
      for rule in yamldecode(module.app.applied["40-networkpolicy.yaml"]).spec.egress :
      try(rule.to[0].podSelector.matchLabels.app, "") == "sandbox-insights" && try(rule.ports[0].port, 0) == 4175
    ])
    error_message = "The bank's NetworkPolicy no longer lets it out to the Insights service's pods on 4175, so Insights says it can't be reached."
  }
}

# The Insights service's pod keeps the bank's settings, for the same reasons,
# carries no Kubernetes API key, and never wears the bank's label: the bank's
# Service and NetworkPolicy pick pods by app: agents-playground.
run "the_insights_container_is_not_root_and_cannot_write_to_itself" {
  command = plan

  assert {
    condition = alltrue([for setting in [
      "runAsNonRoot: true",
      "readOnlyRootFilesystem: true",
      "allowPrivilegeEscalation: false",
      "type: RuntimeDefault",
      "- ALL",
      "automountServiceAccountToken: false",
    ] : strcontains(module.app.applied["25-insights-deployment.yaml"], setting)])
    error_message = "The Insights Deployment lost one of: runAsNonRoot, readOnlyRootFilesystem, allowPrivilegeEscalation false, the RuntimeDefault seccomp profile, dropping ALL capabilities, or automountServiceAccountToken false."
  }

  # Read as YAML, not as text: the file's own comments name the bank's label.
  assert {
    condition = alltrue([for label in [
      yamldecode(module.app.applied["25-insights-deployment.yaml"]).metadata.labels.app,
      yamldecode(module.app.applied["25-insights-deployment.yaml"]).spec.selector.matchLabels.app,
      yamldecode(module.app.applied["25-insights-deployment.yaml"]).spec.template.metadata.labels.app,
    ] : label == "sandbox-insights"])
    error_message = "The Insights Deployment's labels are not all app: sandbox-insights. Wearing app: agents-playground would let the bank's Service send visitors to it and put it under the bank's NetworkPolicy."
  }
}

# Only the bank's pods may reach the Insights service, on its one port, and it
# may reach nothing at all. Its Service stays inside the cluster.
run "the_insights_service_answers_only_the_bank" {
  command = plan

  # Read as YAML: one way in, from the bank's pods on 4175; no way out.
  assert {
    condition = (
      toset(yamldecode(module.app.applied["45-insights-networkpolicy.yaml"]).spec.policyTypes) == toset(["Ingress", "Egress"]) &&
      yamldecode(module.app.applied["45-insights-networkpolicy.yaml"]).spec.podSelector.matchLabels.app == "sandbox-insights" &&
      length(yamldecode(module.app.applied["45-insights-networkpolicy.yaml"]).spec.ingress) == 1 &&
      length(yamldecode(module.app.applied["45-insights-networkpolicy.yaml"]).spec.ingress[0].from) == 1 &&
      yamldecode(module.app.applied["45-insights-networkpolicy.yaml"]).spec.ingress[0].from[0].podSelector.matchLabels.app == "agents-playground" &&
      yamldecode(module.app.applied["45-insights-networkpolicy.yaml"]).spec.ingress[0].ports[0].port == 4175 &&
      length(yamldecode(module.app.applied["45-insights-networkpolicy.yaml"]).spec.egress) == 0
    )
    error_message = "The Insights NetworkPolicy no longer limits it to the bank's pods on 4175 in, and nothing out."
  }

  assert {
    condition     = strcontains(module.app.applied["35-insights-service.yaml"], "type: ClusterIP") && !strcontains(module.app.applied["35-insights-service.yaml"], "nodePort")
    error_message = "The Insights Service is reachable from outside the cluster; only the bank calls it."
  }
}

# The bank finds the service by its name and reads the shared secret from the
# Secret made in modules/app, optionally, so a missing Secret never stops the
# bank. No Secret is ever written in k8s/.
run "the_bank_is_wired_to_the_insights_service" {
  command = plan

  assert {
    condition     = strcontains(module.app.applied_first["10-configmap.yaml"], "INSIGHTS_URL: \"http://sandbox-insights:4175\"")
    error_message = "The ConfigMap no longer points the bank at http://sandbox-insights:4175."
  }

  assert {
    condition     = strcontains(module.app.applied["20-deployment.yaml"], "name: sandbox-insights-secret") && strcontains(module.app.applied["20-deployment.yaml"], "optional: true")
    error_message = "The bank no longer reads INSIGHTS_SECRET from sandbox-insights-secret, optionally."
  }

  assert {
    condition     = alltrue([for body in concat(values(module.app.applied), values(module.app.applied_first)) : !strcontains(body, "kind: Secret")])
    error_message = "A Secret is written in k8s/. The shared secret is made by modules/app (random_password), never kept in the repository."
  }
}

# The front door. Three things are easy to get wrong here and all three are
# silent: an Ingress with no class is accepted and then ignored by every
# controller; a backend naming a port number drifts from the Service; and
# removing the NodePort would break every test in the repo, which reaches the
# app at 127.0.0.1:4273 rather than through the Ingress.
run "the_front_door_is_wired_to_a_controller_and_the_old_way_still_works" {
  command = plan

  assert {
    condition     = contains(keys(module.app.applied), "50-ingress.yaml")
    error_message = "The Ingress is not being applied."
  }

  assert {
    condition     = strcontains(module.app.applied["50-ingress.yaml"], "ingressClassName: traefik")
    error_message = "The Ingress does not name Traefik's class, so the front door ignores it and the rule looks broken rather than unassigned."
  }

  assert {
    condition     = strcontains(module.app.applied["50-ingress.yaml"], "name: http")
    error_message = "The Ingress backend should name the Service port (http), not a number, so the two cannot drift."
  }

  # The Service must stay a NodePort: it is what 127.0.0.1:4273 and every test
  # depends on. The Ingress is an addition, not a replacement.
  assert {
    condition     = strcontains(module.app.applied["30-service.yaml"], "type: NodePort")
    error_message = "The Service is no longer a NodePort, so the direct route at 127.0.0.1:4273 that every test uses is gone."
  }

  # The host port the controller is published on has to exist in the kind
  # config, or the front door is unreachable from the machine.
  assert {
    condition     = length([for m in local.kind_config.nodes[0].extraPortMappings : m if m.containerPort == 80]) == 1
    error_message = "kind/kind-config.yaml publishes no host port for the ingress controller port 80, so nothing can reach the front door."
  }

  # And the app's own mapping has to still be there, found by the Service's
  # nodePort rather than by position.
  assert {
    condition     = local.port_mapping.hostPort == 4273
    error_message = "The app NodePort mapping is no longer published on host port 4273."
  }
}

# Traefik's file, the front door. Two different things apply it and both can get
# the order wrong:
#
#   - Terraform applies documents in PARALLEL. Handled by splitting the
#     namespace into its own resource that the rest depend on, held by a
#     precondition on module.ingress.kubectl_manifest.traefik_namespace. It
#     can't be asserted here: the document list comes from a provider data
#     source, and the providers are mocked in these tests.
#   - The canary's kind path runs `kubectl apply -f` on the file, which applies
#     documents in FILE ORDER. That works only while the Namespace is first.
#
# The other checks are silent when they break: an image without its digest can
# change under the same version; without an address on each Ingress ArgoCD waits
# for it forever; and the dashboard would be one more open page.
run "the_front_door_is_pinned_and_its_file_creates_the_namespace_first" {
  command = plan

  assert {
    condition     = length(regexall("(?m)^kind: ", split("\n---\n", local.traefik_file)[0])) == 1 && strcontains(split("\n---\n", local.traefik_file)[0], "kind: Namespace")
    error_message = "The first document in ${local.traefik_path} is no longer the Namespace. `kubectl apply -f` on that file applies documents in order, so everything after it would be created before the namespace it lives in."
  }

  assert {
    condition     = length(regexall("(?m)^\\s*image: docker\\.io/library/traefik:v\\d+\\.\\d+\\.\\d+@sha256:[0-9a-f]{64}\\s*$", local.traefik_file)) == 1
    error_message = "Traefik's image must name an exact version and its digest, once."
  }

  assert {
    condition     = strcontains(local.traefik_file, "--providers.kubernetesingress.ingressendpoint.hostname=")
    error_message = "Traefik no longer writes an address on each Ingress, so ArgoCD would call the bank and its own screen Progressing forever."
  }

  assert {
    condition     = !strcontains(local.traefik_file, "--api")
    error_message = "Traefik's dashboard is switched on. Nothing here needs it."
  }

  assert {
    condition     = strcontains(local.traefik_file, "runAsNonRoot: true") && strcontains(local.traefik_file, "readOnlyRootFilesystem: true") && strcontains(local.traefik_file, "drop: [\"ALL\"]")
    error_message = "The front door must run without administrator rights, on a read-only file system, with every capability dropped."
  }

  # Both addresses ask for the class this file creates.
  assert {
    condition     = strcontains(file("${path.module}/${local.argocd_dir}/ingress.yaml"), "ingressClassName: traefik")
    error_message = "ArgoCD's screen does not ask for Traefik, so argocd.localhost would not open."
  }
}

# Terraform applies the namespace and the ConfigMap first because it is told
# to. Everything else that reads the folder - `kubectl apply -f k8s/` in
# npm run k8s:deploy, and the canary's kind path - just applies the files in
# alphabetical order. The numeric prefixes are what make that order correct,
# and nothing but this test notices if a new file breaks it.
run "alphabetical_order_is_also_a_safe_order" {
  command = plan

  assert {
    # Sorted by name, the files that must be applied first have to BE the
    # first ones. That is the whole point of the numeric prefixes.
    condition     = slice(sort(tolist(local.manifest_names)), 0, length(local.first_names)) == sort(local.first_names)
    error_message = "Sorted by name, k8s/ does not begin with ${join(" then ", sort(local.first_names))}. A plain 'kubectl apply -f k8s/' would then apply something before the namespace or the ConfigMap it needs. Give the new file a higher numeric prefix."
  }

  assert {
    condition     = alltrue([for name in local.manifest_names : can(regex("^[0-9]{2}-", name))])
    error_message = "Every manifest in k8s/ needs a two-digit prefix, or its place in the apply order is accidental."
  }
}

# Every *.yaml in the folder is applied, so adding a manifest needs no change to
# main.tf, to npm run k8s:deploy or to the canary. This is the test that would
# fail if someone went back to naming files one by one.
run "every_manifest_in_the_folder_is_applied" {
  command = plan

  assert {
    # The namespace is applied by its own resource, so both are counted.
    condition = length(module.app.applied) + length(module.app.applied_first) == length(fileset("${path.module}/../k8s", "*.yaml"))
    # nonsensitive(): the module exports the bodies as sensitive (see its
    # outputs), and a count derived from them inherits the mark, which would
    # otherwise make Terraform hide this message.
    error_message = "Not every manifest in k8s/ was applied: ${nonsensitive(length(module.app.applied) + length(module.app.applied_first))} of ${length(fileset("${path.module}/../k8s", "*.yaml"))}."
  }

  assert {
    condition     = contains(keys(module.app.applied), "20-deployment.yaml") && contains(keys(module.app.applied), "30-service.yaml")
    error_message = "The Deployment and the Service are not both applied: ${nonsensitive(join(", ", keys(module.app.applied)))}."
  }
}

# The GitHub canary applies this same code after every merge and names no
# argocd variable, so the default decides what each merge costs. Off, until it
# has been timed on a runner and switched on there on purpose.
run "argocd_is_not_installed_unless_asked_for" {
  command = plan

  assert {
    condition     = length(module.argocd) == 0 && length(module.sealed_secrets) == 0
    error_message = "ArgoCD is installed by default, so every Kubernetes canary run would download and start it. Keep var.argocd false by default; npm run k8s:tf:up switches it on."
  }

  assert {
    condition     = output.argocd_url == null
    error_message = "The outputs give an address for ArgoCD's screen although it is not installed."
  }
}

# Asked for, it is installed once, and its screen answers through the front door
# the cluster already publishes.
run "argocd_is_installed_when_asked_for" {
  command = plan

  variables {
    argocd = true
  }

  assert {
    condition     = length(module.argocd) == 1
    error_message = "var.argocd is true and ArgoCD is not installed."
  }

  assert {
    # .localhost: browsers send it to this PC with no line in the hosts file.
    # 4280: the front door's host port, already published.
    condition     = output.argocd_url == "http://argocd.localhost:4280"
    error_message = "The address of ArgoCD's screen changed. Expected http://argocd.localhost:4280, got ${coalesce(output.argocd_url, "none")}."
  }
}

# The folder is applied in the order kustomization.yaml lists it, so the
# namespace has to be first, and the three files around upstream's manifest have
# to be named there or they are quietly left out.
run "argocd_folder_applies_its_namespace_first_and_leaves_nothing_out" {
  command = plan

  assert {
    condition     = yamldecode(file("${path.module}/${local.argocd_dir}/kustomization.yaml")).resources[0] == "namespace.yaml"
    error_message = "argocd/kustomization.yaml no longer lists namespace.yaml first. Everything else in it lives in that namespace."
  }

  assert {
    condition = length(setsubtract(local.argocd_files, concat(
      ["kustomization.yaml"],
      yamldecode(file("${path.module}/${local.argocd_dir}/kustomization.yaml")).resources,
      [for p in yamldecode(file("${path.module}/${local.argocd_dir}/kustomization.yaml")).patches : p.path],
    ))) == 0
    error_message = "A file in argocd/ is not named in its kustomization.yaml, so kubectl never applies it."
  }
}

# With ArgoCD the bank has one owner: ArgoCD. If Terraform applied the same
# objects too, each would keep undoing the other.
run "with_argocd_terraform_leaves_the_bank_to_git" {
  command = plan

  variables {
    argocd = true
  }

  assert {
    condition     = length(module.app.applied) == 0
    error_message = "Terraform still applies manifests of the bank although ArgoCD deploys them."
  }

  assert {
    # Not even the namespace: Git has it, and the secret in it is sealed there.
    condition     = length(module.app.applied_first) == 0
    error_message = "With ArgoCD, Terraform applies nothing of k8s/."
  }

  assert {
    condition     = length(module.gitops) == 1 && length(module.sealed_secrets) == 1
    error_message = "ArgoCD is installed, and either nobody tells it which Git folder to deploy, or nothing in the cluster can open the secret in that folder."
  }
}

# The canary's way: the merged commit, with the images built from it, through ArgoCD.
# Only those differ from what the PC's cluster gets.
run "the_canary_deploys_exactly_one_commit_through_argocd" {
  command = plan

  variables {
    argocd        = true
    argocd_commit = "0123456789abcdef0123456789abcdef01234567"
  }

  assert {
    condition     = yamldecode(local.gitops_application).spec.source.targetRevision == var.argocd_commit
    error_message = "ArgoCD would deploy another commit than the one the canary tests."
  }

  assert {
    # Both images of Git's file, under the names they have there, or ArgoCD would
    # deploy the older version Git names and the canary would test that one.
    condition = toset(yamldecode(local.gitops_application).spec.source.kustomize.images) == toset([
      "agents-playground=ghcr.io/asaf-1/sandbox-bank:${var.argocd_commit}",
      "sandbox-insights=ghcr.io/asaf-1/sandbox-insights:${var.argocd_commit}",
    ])
    error_message = "The canary's images are not the two gitops/bank/kustomization.yaml names, in this commit's version."
  }

  assert {
    condition = (
      yamldecode(local.gitops_application).spec.syncPolicy == local.application_source.spec.syncPolicy &&
      yamldecode(local.gitops_application).spec.project == local.application_source.spec.project &&
      yamldecode(local.gitops_application).spec.destination == local.application_source.spec.destination &&
      yamldecode(local.gitops_application).spec.source.path == local.application_source.spec.source.path
    )
    error_message = "The canary's Application differs from gitops/application.yaml in more than the commit, so it no longer tests what the PC's cluster gets."
  }

  assert {
    # The key that opens the sealed secret is on the owner's machine only.
    condition     = length(module.sealed_secrets) == 0
    error_message = "The canary asks for the private key of the sealed secrets, which must never be on GitHub."
  }

  assert {
    condition     = join(",", keys(module.app.applied_first)) == "00-namespace.yaml" && length(module.app.applied) == 0
    error_message = "In the canary Terraform applies more of the bank than the namespace its secret needs. The rest is ArgoCD's."
  }
}

# The commit goes into image names and a command.
run "a_canary_commit_that_is_not_a_full_id_is_refused" {
  command = plan

  variables {
    argocd        = true
    argocd_commit = "main"
  }

  expect_failures = [var.argocd_commit]
}

# The Application builds gitops/bank on this repository's main branch, into the
# namespace those files use.
run "argocd_deploys_the_same_manifests_everyone_else_does" {
  command = plan

  assert {
    condition = (
      yamldecode(local.gitops_application).spec.source.targetRevision == "main" &&
      yamldecode(local.gitops_application).spec.source.path == "gitops/bank"
    )
    error_message = "gitops/application.yaml no longer points at gitops/bank on main."
  }

  assert {
    condition     = yamldecode(local.gitops_application).spec.destination.namespace == local.namespace
    error_message = "gitops/application.yaml deploys into another namespace than k8s/00-namespace.yaml creates."
  }

  assert {
    # A project that does not allow them is refused by ArgoCD, and up would wait
    # ten minutes for nothing.
    condition = (
      yamldecode(local.gitops_application).spec.project == yamldecode(local.gitops_project).metadata.name &&
      contains(yamldecode(local.gitops_project).spec.sourceRepos, yamldecode(local.gitops_application).spec.source.repoURL) &&
      contains(
        [for d in yamldecode(local.gitops_project).spec.destinations : "${d.server} ${d.namespace}"],
        "${yamldecode(local.gitops_application).spec.destination.server} ${yamldecode(local.gitops_application).spec.destination.namespace}"
      )
    )
    error_message = "gitops/project.yaml does not allow what gitops/application.yaml asks for."
  }

  assert {
    # Every kind of object the bank has, or ArgoCD refuses to deploy it.
    condition = alltrue([
      for name in local.manifest_names : contains(
        [for k in concat(yamldecode(local.gitops_project).spec.clusterResourceWhitelist, yamldecode(local.gitops_project).spec.namespaceResourceWhitelist) : k.kind],
        yamldecode(file("${local.manifest_dir}/${name}")).kind
      )
    ])
    error_message = "A manifest in k8s/ is of a kind gitops/project.yaml does not allow, so ArgoCD would refuse it. Add the kind there."
  }

  assert {
    # Terraform waits for Synced and Healthy, which would never come if a person
    # had to press the button first.
    condition     = can(yamldecode(local.gitops_application).spec.syncPolicy.automated.prune)
    error_message = "gitops/application.yaml no longer syncs by itself, so npm run k8s:tf:up would wait for a sync nobody starts."
  }

  assert {
    condition     = try(yamldecode(local.gitops_application).spec.syncPolicy.retry.refresh, false)
    error_message = "gitops/application.yaml retries a failed sync with the commit that failed, so the commit that fixes it waits behind it. Keep retry.refresh true."
  }

  assert {
    # Kustomize takes no wildcard, so a manifest added to k8s/ and not to this
    # list would reach every cluster but ArgoCD's, without a word.
    condition = (
      join(" ", sort([for r in yamldecode(file("${path.module}/../gitops/bank/kustomization.yaml")).resources : basename(r) if startswith(r, "../../k8s/")])) == join(" ", sort(tolist(local.manifest_names)))
    )
    error_message = "gitops/bank/kustomization.yaml does not list exactly the manifests in k8s/, so ArgoCD would deploy a different bank than everyone else."
  }
}
