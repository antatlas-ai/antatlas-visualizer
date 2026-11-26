#!/usr/bin/env bash
# solo gate — every check must pass before a commit. Git's pre-commit hook (.githooks/pre-commit)
# runs this script before every commit in the repo.
# Keep one `run` line for each check that the stack has; delete the others.
# A compound command goes in quotes: run tests bash -c 'cd api && npm test'
set -uo pipefail
cd "$(dirname "$0")/.."

fail=0
run() {
  local name="$1"
  shift
  local out
  if out="$("$@" 2>&1)"; then
    echo "✓ $name"
  else
    echo "✗ $name"
    printf '%s\n' "$out" | tail -30
    fail=1
  fi
}

run lint   npm run lint
run tests  npm test
run build  npm run build

exit "$fail"
