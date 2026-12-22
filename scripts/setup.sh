#!/usr/bin/env bash
# Checks the requirements. With --photos, also fetches the Taste Skill photo library.
set -euo pipefail
cd "$(dirname "$0")/.."

TASTE_REPO=https://github.com/Leonxlnx/taste-skill
TASTE_COMMIT=bada7b70eb0c0f0d59ebfeac5c3022d54646b0eb
PHOTOS=.claude/skills/design-taste-frontend/assets/photos/img

problems=0
require() {
  if command -v "$1" >/dev/null 2>&1; then echo "ok       $1"; else echo "missing  $1: $2"; problems=1; fi
}

require git "https://git-scm.com"
require node "Node.js 22 or later, https://nodejs.org"
require npx "comes with Node.js"
require claude "https://claude.com/claude-code"

if command -v node >/dev/null 2>&1 && [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 22 ]; then
  echo "old      node: version 22 or later is needed"
  problems=1
fi

if [ "${1:-}" = "--photos" ]; then
  if [ -d "$PHOTOS" ]; then
    echo "ok       photo library"
  else
    tmp=$(mktemp -d)
    trap 'rm -rf "$tmp"' EXIT
    echo "fetching the photo library (about 65 MB)"
    git -C "$tmp" init -q
    git -C "$tmp" fetch -q --depth 1 "$TASTE_REPO" "$TASTE_COMMIT"
    git -C "$tmp" checkout -q FETCH_HEAD -- skills/taste-skill/assets/photos/img
    cp -r "$tmp/skills/taste-skill/assets/photos/img" "$PHOTOS"
    echo "ok       photo library"
  fi
fi

exit "$problems"
