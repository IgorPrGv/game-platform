#!/usr/bin/env bash
set -euo pipefail

repo_dir=$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)
functions_dir="$repo_dir/functions"
output_dir="$functions_dir/dist/lambda"
stage=$(mktemp -d)
trap 'rm -rf -- "$stage"' EXIT

npm --prefix "$functions_dir" ci
npm --prefix "$functions_dir" run build

mkdir -p "$stage/offers" "$stage/media"
cp "$functions_dir/offers-ingest/dist/index.cjs" "$stage/offers/"
cp "$functions_dir/media-processing/dist/index.cjs" "$stage/media/"
cp "$functions_dir/package.json" "$functions_dir/package-lock.json" "$stage/media/"
npm --prefix "$stage/media" ci --omit=dev --os=linux --cpu=x64 --libc=glibc

# Keep a rebuild of the same sources from changing the deployment hash through timestamps alone.
(
  cd "$stage/offers"
  touch -t 198001010000 index.cjs
  zip -qX "$stage/offers-ingest.zip" index.cjs
)
(
  cd "$stage/media"
  find index.cjs node_modules -type f -exec touch -t 198001010000 {} +
  find index.cjs node_modules -type f | LC_ALL=C sort | zip -qX "$stage/media-processing.zip" -@
)

mkdir -p "$output_dir"
mv -- "$stage/offers-ingest.zip" "$stage/media-processing.zip" "$output_dir/"
printf '%s\n' "$output_dir/offers-ingest.zip" "$output_dir/media-processing.zip"
