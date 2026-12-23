#!/usr/bin/env bash
# Compares every file on the live site with the fingerprints published with the release.
# Usage: scripts/check-live.sh <release-hashes.txt> <site address, e.g. https://potli-furrysh.github.io/potli/>
# Prints each file that differs and exits 1 if any do (security review F1).
set -euo pipefail
hashes="$1"
site="${2%/}"
bad=0
while read -r want file; do
  [ -n "$file" ] || continue
  got=$(curl -fsSL --retry 3 --max-time 30 -H 'Cache-Control: no-cache' "$site/$file?check=$(date +%s)" | sha256sum | cut -d' ' -f1) || got="(could not fetch)"
  if [ "$got" != "$want" ]; then
    echo "DIFFERENT: $file"
    echo "  release: $want"
    echo "  live:    $got"
    bad=1
  fi
done < "$hashes"
if [ "$bad" = 0 ]; then
  echo "All $(grep -c . "$hashes") files on $site match the release."
fi
exit "$bad"
