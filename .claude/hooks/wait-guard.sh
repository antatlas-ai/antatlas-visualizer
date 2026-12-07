#!/usr/bin/env bash
# solo wait guard — a Claude Code PreToolUse hook (Bash). It stops a wait of an agent at once:
#   - a loop (`while`, `until`, `for`) with a `sleep` in it: the agent polls a state;
#   - a `sleep` of more than 30 s.
# The hook denies the command, and its reason tells the agent what to do. Thus a hung wait never
# starts, and nobody must watch a timer. A short `sleep` alone (at most 30 s) passes.
# It does not read a text in quotes or the body of a heredoc: a commit message or a document that
# names «for» and «sleep» passes.
# Limits: it reads the words of the command, not its meaning. A loop in quotes (bash -c '…') or in
# a script (python3 -, node -e) can still wait: this check does not see it.
input="$(cat)"
if command -v jq >/dev/null 2>&1; then
  command="$(printf '%s' "$input" | jq -r '.tool_input.command // empty' 2>/dev/null)"
else
  # Without jq: a rough extraction of the command (one line, no escaped quotes).
  command="$(printf '%s' "$input" | sed -n 's/.*"command"[[:space:]]*:[[:space:]]*"\([^"]*\)".*/\1/p' | head -1)"
fi
[ -n "$command" ] || exit 0
# The command without the bodies of the heredocs and without the texts in quotes.
command="$(printf '%s' "$command" | perl -0777 -pe '
  s/<<-?[ \t]*([\x27"]?)(\w+)\1[^\n]*\n.*?^\t*\2[ \t]*$/ /smg;
  s/\x27[^\x27]*\x27/ /g;
  s/"(?:[^"\\]|\\.)*"/ /sg;
')"

deny() {
  local reason="solo wait guard: $1. Do not wait for a state. Check it one time, then continue, or stop and write in your report what you wait for."
  if command -v jq >/dev/null 2>&1; then
    jq -nc --arg r "$reason" \
      '{hookSpecificOutput: {hookEventName: "PreToolUse", permissionDecision: "deny", permissionDecisionReason: $r}}'
  else
    printf '{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"deny","permissionDecisionReason":"%s"}}\n' "$reason"
  fi
  exit 0
}

word='(^|[^[:alnum:]_-])'
end='([^[:alnum:]_-]|$)'
has_sleep=0
printf '%s' "$command" | grep -Eq "${word}sleep${end}" && has_sleep=1
[ "$has_sleep" = 1 ] || exit 0

if printf '%s' "$command" | grep -Eq "${word}(while|until|for)${end}"; then
  deny "this command waits in a loop with sleep"
fi

# Each duration after `sleep`: a number of seconds, or a number with the unit s, m, h or d.
for duration in $(printf '%s' "$command" | grep -Eo "${word}sleep[[:space:]]+[0-9.]+[smhd]?" | grep -Eo '[0-9.]+[smhd]?$'); do
  number="${duration%[smhd]}"
  unit="${duration#"$number"}"
  case "$unit" in
    m | h | d) deny "this command sleeps for $duration" ;;
  esac
  if awk -v n="$number" 'BEGIN { exit !(n > 30) }'; then
    deny "this command sleeps for $duration"
  fi
done
exit 0
