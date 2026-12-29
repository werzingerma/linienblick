#!/usr/bin/env bash
# Scan the exact local images, including builds that have no registry tag.
set -euo pipefail
: "${1:?Provide at least one image}"
scanner=aquasec/trivy:0.77.0@sha256:6c905f47039ccead7e05e9c452b9a880e02d5a410d7eb6b70fa71fd9f7f54a36
mkdir -p "$RUNNER_TEMP/scan"
rc=0
for ref in "$@"; do
  echo "Scanning $ref"
  id=$(docker image inspect --format '{{.Id}}' "$ref")
  docker save -o "$RUNNER_TEMP/scan/image.tar" "$id"
  docker run --rm -v "$RUNNER_TEMP/scan:/input:ro" -v trivy-cache:/root/.cache/trivy "$scanner" \
    image --input /input/image.tar --scanners vuln --no-progress --severity HIGH,CRITICAL \
    --ignore-unfixed --exit-code 1 || rc=1
done
exit "$rc"
