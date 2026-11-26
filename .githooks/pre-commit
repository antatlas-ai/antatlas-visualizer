#!/usr/bin/env bash
# solo pre-commit — git runs it before EVERY commit in this repo (by Claude or by you), whatever
# the form of the command; .githooks/pre-merge-commit runs it before merge commits. Installed by
# the first code stage of /solo as .githooks/pre-commit, with `git config core.hooksPath .githooks`.
#   1. The QA tests locked for a stage must be committed exactly as QA wrote them — checked in the
#      index (the tree git is about to commit), as regular files. Always checked, even when the
#      gate is skipped. A lock whose `Solo-Stage: <id>` (or `Solo-Slice: <id>`) commit exists is stale and ignored.
#   2. The working tree must equal the commit (no unstaged changes, no untracked files): the gate
#      can only vouch for the tree it runs on.
#   3. scripts/gate.sh must pass.
# Skip 2 and 3 (never 1) for one commit, only with the user's OK:
#   SOLO_GATE_SKIP=1 git commit …     — Claude's guard hook asks the user first.
# You can always bypass everything yourself: git commit --no-verify
set -u
root="$(git rev-parse --show-toplevel)" || exit 1
cd "$root" || exit 1
gitdir="$(git rev-parse --git-dir)"

# 1. QA locks, against the staged content.
bad=""
for d in "$gitdir"/solo-qa/*/; do
  [ -f "${d}files.sha" ] || continue
  id="$(basename "$d")"
  if [ -n "$(git log -1 -E --format=%H --grep="^Solo-(Stage|Slice): $id\$" 2>/dev/null)" ]; then
    echo "solo gate: the QA lock of $id is stale (its stage commit exists) — ignored. Clean up: qa-lock.sh prune" >&2
    continue
  fi
  while IFS= read -r line; do
    want="${line%% *}"
    path="${line#*  }"
    mode="$(git --literal-pathspecs ls-files -s -- "$path" | cut -d' ' -f1)"
    if [ -z "$mode" ]; then
      bad="${bad}  $id: $path — not staged (the commit must include the QA test)\n"
    elif [ "$mode" != 100644 ] && [ "$mode" != 100755 ]; then
      bad="${bad}  $id: $path — staged as mode $mode, not as a regular file\n"
    elif [ "$(git show ":$path" | shasum | cut -c1-40)" != "$want" ]; then
      bad="${bad}  $id: $path — the staged version differs from the locked one\n"
    fi
  done < "${d}files.sha"
done
if [ -n "$bad" ]; then
  printf 'solo gate: BLOCKED — locked QA tests:\n%b' "$bad" >&2
  echo "Restore: ~/.claude/skills/solo/scripts/qa-lock.sh restore <Sxx>, then git add the files." >&2
  echo "A QA test looks wrong → ask the user; never edit it to get green." >&2
  exit 1
fi

if [ "${SOLO_GATE_SKIP:-}" = 1 ]; then
  echo "solo gate: tree check and scripts/gate.sh skipped for this commit (SOLO_GATE_SKIP=1)" >&2
  exit 0
fi

# 2. The working tree must be the tree being committed.
dirty="$(git -c core.quotePath=false diff --name-only; git -c core.quotePath=false ls-files -o --exclude-standard)"
if [ -n "$dirty" ]; then
  echo "solo gate: BLOCKED — the working tree differs from this commit, so the gate cannot vouch for it." >&2
  echo "Unstaged or untracked:" >&2
  printf '%s\n' "$dirty" | head -10 | sed 's/^/  /' >&2
  echo "Stage them (git add -A) or stash them, then commit again." >&2
  exit 1
fi

# 3. The gate.
if [ ! -x scripts/gate.sh ]; then
  echo "solo gate: BLOCKED — scripts/gate.sh is missing or not executable. Restore it (chmod +x scripts/gate.sh)." >&2
  exit 1
fi
if ! out="$(scripts/gate.sh 2>&1)"; then
  echo "solo gate: BLOCKED — scripts/gate.sh failed. Fix the code, then commit again." >&2
  printf '%s\n' "$out" | tail -40 >&2
  exit 1
fi
exit 0
