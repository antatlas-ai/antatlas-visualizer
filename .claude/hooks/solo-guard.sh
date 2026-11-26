#!/usr/bin/env bash
# solo guard — a Claude Code PreToolUse hook (Bash, Edit, Write, MultiEdit, NotebookEdit).
# The real checks run in git (.githooks/pre-commit). This hook stops Claude from going around
# them without the user: for each of these actions it asks the user to approve in the UI.
#   - git commit with --no-verify or -n; a change of core.hooksPath; SOLO_GATE_SKIP;
#   - a Bash command that touches .githooks/ or .git/solo-qa/ directly;
#   - `qa-lock.sh lock` over an active lock, or `qa-lock.sh clear` before the stage commit;
#   - an edit of scripts/gate.sh, .githooks/*, .claude/settings*.json, .claude/hooks/*,
#     or of a QA test that is locked for the current stage.
# Limits: a Bash command can still change a file in ways this text check does not see. It stops
# shortcuts and accidents; git's pre-commit hook is the enforcement.
input="$(cat)"
field() {
  if command -v jq >/dev/null 2>&1; then
    printf '%s' "$input" | jq -r "$1 // empty" 2>/dev/null
  else
    # Without jq: a rough extraction of one string field.
    printf '%s' "$input" | sed -n "s/.*\"$2\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p" | head -1
  fi
}
ask() {
  local reason="solo guard: $1 — approve only if you (the user) asked for this."
  if command -v jq >/dev/null 2>&1; then
    jq -n --arg r "$reason" '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "ask", permissionDecisionReason: $r}}'
  else
    printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"%s"}}\n' "$(printf '%s' "$reason" | tr -d '"\\')"
  fi
  exit 0
}

tool="$(field '.tool_name' tool_name)"
root="${CLAUDE_PROJECT_DIR:-$(git rev-parse --show-toplevel 2>/dev/null)}"

case "$tool" in
  Bash)
    cmd="$(field '.tool_input.command' command)"
    [ -n "$cmd" ] || exit 0
    case "$cmd" in
      *SOLO_GATE_SKIP*) ask "this command skips the quality gate (SOLO_GATE_SKIP)" ;;
      *core.hooksPath*) ask "this command changes or overrides git's hooks path" ;;
      *.githooks/*|*.git/solo-qa*) ask "this command touches the git hooks or the QA locks directly" ;;
    esac
    gitdir="$(git -C "$root" rev-parse --git-dir 2>/dev/null)"
    case "$gitdir" in /*|'') ;; *) gitdir="$root/$gitdir" ;; esac
    if [ -n "$gitdir" ]; then
      for m in $(printf '%s' "$cmd" | grep -oE 'qa-lock\.sh[[:space:]]+(lock|clear)[[:space:]]+[SC][0-9]{2,3}[a-z]?' | tr -s '[:space:]' ':'); do
        action="$(printf '%s' "$m" | cut -d: -f2)"
        id="$(printf '%s' "$m" | cut -d: -f3)"
        [ -f "$gitdir/solo-qa/$id/files.sha" ] || continue
        if [ "$action" = lock ]; then
          ask "this replaces the active QA lock of $id (new or changed QA tests)"
        elif [ -z "$(git -C "$root" log -1 -E --format=%H --grep="^Solo-(Stage|Slice): $id\$" 2>/dev/null)" ]; then
          ask "this clears the QA lock of $id before its stage commit exists"
        fi
      done
    fi
    if printf '%s' "$cmd" | grep -q 'commit'; then
      if printf '%s' "$cmd" | grep -Eq -- '--no-verify|(^|[[:space:]])-[a-zA-Z]*n[a-zA-Z]*([[:space:]]|$)'; then
        ask "this git commit may skip the pre-commit hook (--no-verify / -n)"
      fi
    fi
    ;;
  Edit|Write|MultiEdit|NotebookEdit)
    path="$(field '.tool_input.file_path // .tool_input.notebook_path' file_path)"
    [ -n "$path" ] || path="$(field '.tool_input.notebook_path' notebook_path)"
    [ -n "$path" ] || exit 0
    rel="${path#"$root"/}"
    case "$rel" in
      scripts/gate.sh|.githooks/*|.claude/settings.json|.claude/settings.local.json|.claude/hooks/*)
        ask "an edit of the quality gate ($rel)" ;;
    esac
    gitdir="$(git -C "$root" rev-parse --git-dir 2>/dev/null)" || exit 0
    case "$gitdir" in /*) ;; *) gitdir="$root/$gitdir" ;; esac
    for f in "$gitdir"/solo-qa/*/files.sha; do
      [ -f "$f" ] || continue
      if cut -c43- "$f" | grep -Fxq -- "$rel"; then
        ask "an edit of a locked QA test ($rel) — the developer must not change it"
      fi
    done
    ;;
esac
exit 0
