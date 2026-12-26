#!/usr/bin/env bash
# Builds the bank's image and the Insights service's, and puts both in an image
# store, named by the commit they were built from:
#
#   <prefix>/sandbox-bank:<commit>
#   <prefix>/sandbox-insights:<commit>
#
# publish-bank-images.yml runs it on GitHub. It is a script and not steps in that
# file, so the same lines can be tried on a PC against a throwaway store.
#
#   IMAGE_PREFIX  where they go: ghcr.io/asaf-1
#   REVISION      the full commit id
#
# There is no "latest": a name that moves can't say which version runs, and
# going back needs the old name to still mean the old version.
set -euo pipefail

: "${IMAGE_PREFIX:?Set IMAGE_PREFIX, for example ghcr.io/asaf-1}"
: "${REVISION:?Set REVISION to the full commit id}"

if [[ ! "$REVISION" =~ ^[0-9a-f]{40}$ ]]; then
  echo "REVISION must be a full commit id (40 characters), got: $REVISION" >&2
  exit 1
fi

# publish <name> <folder> [more docker build arguments]
publish() {
  local image="$IMAGE_PREFIX/$1:$REVISION" folder="$2"
  shift 2

  # A version is published once. Building it again would put slightly different
  # bytes under a name something may already run.
  if docker buildx imagetools inspect "$image" > /dev/null 2>&1; then
    echo "$image is already there; kept."
    return
  fi

  # --provenance/--sbom off, as in k8s-canary.yml: one plain image per name. The
  # source label is what links the package to this repository on GitHub.
  docker build \
    --provenance=false \
    --sbom=false \
    --label "org.opencontainers.image.source=https://github.com/asaf-1/Agents-Sandbox" \
    --label "org.opencontainers.image.revision=$REVISION" \
    -t "$image" \
    "$@" \
    "$folder"
  docker push "$image"
}

# The bank names its commit on GET /api/bank/health/ready.
publish sandbox-bank . --build-arg "APP_REVISION=$REVISION"
publish sandbox-insights services/insights
