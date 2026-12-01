#!/usr/bin/env bash
# solo guard — a Claude Code PreToolUse hook (Bash, Edit, Write, MultiEdit, NotebookEdit).
# The real checks run in git (.githooks/pre-commit). This hook stops Claude from going around
# them without the user: for each of these actions it asks the user to approve in the UI.
#   - git commit with --no-verify or -n, git merge with --no-verify; SOLO_GATE_SKIP=…;
#   - a change of core.hooksPath to a folder other than .githooks (not for a repo in a temporary
#     folder: `git -C <folder>`, or a `cd <folder>` before the git command);
#   - a Bash command that can change a gate file: .githooks/, .git/solo-qa/, scripts/gate.sh,
#     .claude/settings*.json, .claude/hooks/ (a command that only reads or runs one passes);
#   - `qa-lock.sh lock` over an active lock, or `qa-lock.sh clear` before the stage commit;
#   - an edit of scripts/gate.sh, .githooks/*, .claude/settings*.json, .claude/hooks/*,
#     or of a QA test that is locked for the current stage.
# The Bash checks read the words of each command on the command line. The body of a heredoc is
# data, and a text in quotes is one word. Thus "commit", "-n" or ".git/solo-qa" in a document,
# in a commit message or in a Python script do not ask. A `<<WORD` in quotes or in a comment does
# not start a heredoc: the next lines are commands.
# Limits: a script (python3 - <<EOF, node -e, bash -c "…") can still change a file in ways that
# this check does not see. It stops shortcuts and accidents; git's pre-commit hook is the
# enforcement.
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

# Prints each simple command of a Bash command on a line of its own. It removes the body of each
# heredoc (the lines after `<<WORD` up to WORD), the comments, the quote marks and the path of
# the repo. In quotes, a space becomes \037 (a text in quotes stays one word) and `>` becomes
# \036 (only a `>` outside quotes is a redirection). A command substitution (`$(…)`, `…`) is a
# command of its own on the next line; \035 marks its place in the command before it.
read -r -d '' split_commands_awk <<'AWK'
function remove(s, t,   out, i) {
  if (length(t) < 2) return s
  out = ""
  while ((i = index(s, t)) > 0) { out = out substr(s, 1, i - 1); s = substr(s, i + length(t)) }
  return out s
}
function emit() { if (part ~ /[^ \t]/) print part; part = "" }
function quoted(c) { return c ~ /[ \t\n]/ ? "\037" : (c == ">" ? "\036" : c) }
pending {
  line = $0
  if (tabs[done + 1]) sub(/^\t+/, "", line)
  if (line == word[done + 1] && ++done == pending) pending = done = 0
  next
}
# A `<<WORD` starts a heredoc only outside quotes and comments. The quotes and the command
# substitutions in double quotes (`"$(cat <<EOF`) continue from one line to the next.
{
  text = text $0 "\n"
  n = length($0)
  for (i = 1; i <= n; i++) {
    c = substr($0, i, 1)
    if (scanQuote == "'") { if (c == "'") scanQuote = ""; continue }
    if (c == "\\") { i++; continue }
    if (scanQuote == "\"") {
      if (c == "\"") scanQuote = ""
      else if (c == "$" && substr($0, i + 1, 1) == "(") { scanSaved[++scanDepth] = scanQuote; scanCloser[scanDepth] = ")"; scanQuote = ""; i++ }
      else if (c == "`") { scanSaved[++scanDepth] = scanQuote; scanCloser[scanDepth] = "`"; scanQuote = "" }
      continue
    }
    if (c == "'" || c == "\"") { scanQuote = c; continue }
    if (c == "#" && (i == 1 || substr($0, i - 1, 1) ~ /[ \t;&|()]/)) break
    if (c == ")" || c == "`") {
      if (scanDepth > 0 && scanCloser[scanDepth] == c) scanQuote = scanSaved[scanDepth--]
      else if (c == "`") { scanSaved[++scanDepth] = ""; scanCloser[scanDepth] = "`" }
      continue
    }
    if (c == "(") { scanSaved[++scanDepth] = ""; scanCloser[scanDepth] = ")"; continue }
    if (substr($0, i, 3) == "<<<") { i += 2; continue }
    if (substr($0, i, 2) == "<<" && match(substr($0, i), /^<<-?[ \t]*\\?["']?[A-Za-z_][A-Za-z0-9_]*["']?/)) {
      token = substr($0, i, RLENGTH)
      i += RLENGTH - 1
      tabs[++pending] = (substr(token, 3, 1) == "-")
      sub(/^<<-?[ \t]*\\?["']?/, "", token)
      sub(/["']$/, "", token)
      word[pending] = token
    }
  }
}
END {
  text = remove(text, ENVIRON["GUARD_ROOT"] "/")
  text = remove(text, "\"$CLAUDE_PROJECT_DIR\"/")
  text = remove(text, "$CLAUDE_PROJECT_DIR/")
  text = remove(text, "\"${CLAUDE_PROJECT_DIR}\"/")
  text = remove(text, "${CLAUDE_PROJECT_DIR}/")
  n = length(text); quote = ""; depth = 0; part = ""
  for (i = 1; i <= n; i++) {
    c = substr(text, i, 1); after = substr(text, i + 1, 1)
    if (quote == "'") {
      if (c == "'") quote = ""; else part = part quoted(c)
      continue
    }
    if (c == "\\") {
      i++
      if (after != "\n") part = part (quote == "" && after !~ /[ \t]/ ? after : quoted(after))
      continue
    }
    if (quote == "\"") {
      if (c == "\"") quote = ""
      else if (c == "$" && after == "(") { part = part "\035"; emit(); saved[++depth] = quote; closer[depth] = ")"; quote = ""; i++ }
      else if (c == "`") { part = part "\035"; emit(); saved[++depth] = quote; closer[depth] = "`"; quote = "" }
      else part = part quoted(c)
      continue
    }
    if (c == "'" || c == "\"") { quote = c; continue }
    if (c == "#" && (part == "" || part ~ /[ \t]$/)) {
      while (i < n && substr(text, i + 1, 1) != "\n") i++
      continue
    }
    if (c == ")" || c == "`") {
      if (depth > 0 && closer[depth] == c) { emit(); quote = saved[depth--] }
      else if (c == "`") { part = part "\035"; emit(); saved[++depth] = ""; closer[depth] = "`" }
      else emit()
      continue
    }
    if (c == "(") {
      if (substr(part, length(part)) == "$") part = substr(part, 1, length(part) - 1) "\035"
      emit(); saved[++depth] = ""; closer[depth] = ")"; continue
    }
    if (c == "&" && (substr(text, i - 1, 1) == ">" || after == ">")) { part = part c; continue }
    if (c == "|" && substr(text, i - 1, 1) == ">") { part = part c; continue }
    if (c == ";" || c == "&" || c == "|" || c == "\n") { emit(); continue }
    part = part c
  }
  emit()
}
AWK

# A word that names a gate file. The awk program removed the path of the repo before it.
gate_path='\.githooks(/|$)|\.git/solo-qa|(^|=)(\./)?(scripts/gate\.sh|\.claude/settings(\.local)?\.json|\.claude/hooks(/|$))'
reading_commands=' ls cat head tail less more grep egrep fgrep rg ag wc stat file diff cmp comm test [ [[ shasum sha1sum sha256sum md5 md5sum cut sort uniq tr echo printf readlink realpath basename dirname tree jq bat nl od xxd hexdump strings cd pushd popd true false for case select in done fi esac } ]] '

is_reading() { case "$reading_commands" in *" $1 "*) return 0 ;; esac; return 1; }
is_hooks_path_key() { case "$1" in [Cc][Oo][Rr][Ee].[Hh][Oo][Oo][Kk][Ss][Pp][Aa][Tt][Hh]) return 0 ;; esac; return 1; }
has_word() { # $1 = an extended regular expression; looks at the words after the command word
  local k=$((start + 1))
  while [ "$k" -lt "$count" ]; do [[ ${words[$k]} =~ $1 ]] && return 0; k=$((k + 1)); done
  return 1
}

# Sets `start` to the position of the command word: after the keywords, the variable
# assignments and the wrappers (env, sudo, command, …) with their options.
find_command_word() {
  local wrapped=0
  start=0
  while [ "$start" -lt "$count" ]; do
    case "${words[$start]}" in
      if|then|else|elif|do|while|until|'!'|'{'|time) ;;
      env|sudo|command|builtin|exec|nohup|nice|xargs) wrapped=1 ;;
      -*) [ "$wrapped" = 1 ] || return 0 ;;
      [A-Za-z_]*=*) ;;
      *) return 0 ;;
    esac
    start=$((start + 1))
  done
}

# The state of the command so far, for the hooks path of a repo in a temporary folder:
# `work_folder` — the folder of the last `cd`; `assignments` — the variables that the command set
# (`NAME=value` lines; the value of `$(…)` is the text of that command); `substitution_owner` — the
# `cd` or the variable that gets the text of the next command substitution.
work_folder=""; assignments=""; substitution_owner=""; git_folder=""
marker="$(printf '\035')"

# Replaces `$NAME` and `${NAME}` with the values that the command set before.
expand_variables() {
  local text="$1" line name value pattern k
  while IFS= read -r line; do
    [ -n "$line" ] || continue
    name="${line%%=*}"; value="${line#*=}"
    text="${text//\$\{$name\}/$value}"
    pattern='^(.*)\$'"$name"'([^A-Za-z0-9_].*)?$'
    k=0
    while [ "$k" -lt 10 ] && [[ $text =~ $pattern ]]; do
      text="${BASH_REMATCH[1]}$value${BASH_REMATCH[2]}"; k=$((k + 1))
    done
  done <<< "$assignments"
  printf '%s' "$text"
}

is_temporary_folder() {
  case "$1" in *scratchpad*|/tmp/*|/private/tmp/*|/var/folders/*|*mktemp*|*TMPDIR*) return 0 ;; esac
  return 1
}

# Asks when git's hooks path becomes a folder other than .githooks. A demo repo in a temporary
# folder can turn off its own hooks: the git command must run in that folder (`git -C <folder>`, or
# a `cd <folder>` before it in the same command). A temporary path in another command does not count.
check_hooks_path() {
  local folder
  case "$1" in .githooks|./.githooks|.githooks/|./.githooks/) return 0 ;; esac
  folder="$git_folder"
  if [ -z "$folder" ]; then folder="$work_folder"
  elif [ -n "$work_folder" ]; then case "$folder" in /*|\$*|"$marker"*) ;; *) folder="$work_folder/$folder" ;; esac
  fi
  [ -n "$folder" ] && is_temporary_folder "$(expand_variables "$folder")" && return 0
  ask "this command changes or overrides git's hooks path (core.hooksPath ${1:-unset})"
}

# Keeps the folder of a `cd` and the variables of an assignment for `check_hooks_path`.
# A value that is a command substitution (\035) gets the text of the next command.
remember_command_state() {
  local k word
  if [ -n "$substitution_owner" ]; then
    if [ "$substitution_owner" = cd ]; then work_folder="$1"
    else assignments="$assignments"$'\n'"$substitution_owner=$1"
    fi
    substitution_owner=""
  fi
  if [ "$start" -eq "$count" ]; then
    k=0
    while [ "$k" -lt "$count" ]; do
      word="${words[$k]}"
      if [[ $word =~ ^[A-Za-z_][A-Za-z0-9_]*= ]]; then
        if [ "${word#*=}" = "$marker" ]; then substitution_owner="${word%%=*}"
        else assignments="$assignments"$'\n'"$word"
        fi
      fi
      k=$((k + 1))
    done
  elif [ "$base" = cd ]; then
    word="${words[$((start + 1))]:-}"
    if [ "$word" = "$marker" ]; then substitution_owner=cd; else work_folder="$word"; fi
  fi
}

# A command that names a gate file but does not change it: it reads it, runs it, or is a git
# command that does not write to the working tree.
is_safe_with_gate_file() {
  [[ $name =~ $gate_path ]] && return 0
  case "$base" in
    bash|sh|zsh) [[ ${words[$((start + 1))]:-} =~ $gate_path ]]; return ;;
    sed|awk|gawk) ! has_word '^(-[A-Za-z]*i|--in-place)' ; return ;;
    find) ! has_word '^-(delete|exec|execdir|ok|okdir|fprint|fprint0|fprintf|fls)$'; return ;;
    cp|rsync|ditto|install|ln) ! [[ ${words[$((count - 1))]} =~ $gate_path ]]; return ;;
    git)
      case "$sub" in
        status|log|show|diff|ls-files|ls-tree|rev-parse|cat-file|blame|grep|shortlog|describe|add|commit|config|check-ignore|reflog|diff-tree|diff-index|whatchanged|merge-base) return 0 ;;
      esac
      return 1 ;;
  esac
  is_reading "$base"
}

check_git_commit() {
  local j=$((sub_at + 1)) letters k word
  while [ "$j" -lt "$count" ]; do
    word="${words[$j]}"
    case "$word" in
      --) return 0 ;;
      --no-veri*) ask "this git commit skips the pre-commit hook (--no-verify)" ;;
      -m|-F|-C|-c|-t|--message|--file|--author|--date|--template|--reuse-message|--reedit-message|--fixup|--squash|--cleanup|--trailer|--pathspec-from-file)
        j=$((j + 2)); continue ;;
      --*) ;;
      -?*)
        letters="${word#-}"; k=0
        while [ "$k" -lt "${#letters}" ]; do
          case "${letters:$k:1}" in
            n) ask "this git commit skips the pre-commit hook (-n)" ;;
            m|F|C|c|t) [ "$k" -eq $((${#letters} - 1)) ] && j=$((j + 1)); break ;;
            S|u) break ;;
          esac
          k=$((k + 1))
        done ;;
    esac
    j=$((j + 1))
  done
}

check_git_config() {
  local j=$((sub_at + 1)) word key=0 mode=set value=""
  while [ "$j" -lt "$count" ]; do
    word="${words[$j]}"
    case "$word" in
      --get|--get-all|--get-regexp|--get-urlmatch|-l|--list|--show-origin|--show-scope|--name-only|get|list) mode=read ;;
      --unset|--unset-all|unset) mode=unset ;;
      --file|-f|--blob|--type|--default|--comment|--value) j=$((j + 2)); continue ;;
      -*|set) ;;
      *) if [ "$key" = 1 ]; then [ -n "$value" ] || value="$word"; elif is_hooks_path_key "$word"; then key=1; fi ;;
    esac
    j=$((j + 1))
  done
  [ "$key" = 1 ] || return 0
  case "$mode" in
    read) ;;
    unset) check_hooks_path "" ;;
    *) [ -z "$value" ] || check_hooks_path "$value" ;;
  esac
}

# Finds the git subcommand (`sub`, `sub_at`) and checks `git -c core.hooksPath=…`.
check_git_command() {
  local j=$((start + 1)) word
  sub=""; sub_at=$count; git_folder=""
  while [ "$j" -lt "$count" ]; do
    word="${words[$j]}"
    case "$word" in
      -c)
        word="${words[$((j + 1))]:-}"
        is_hooks_path_key "${word%%=*}" && check_hooks_path "${word#*=}"
        j=$((j + 2)); continue ;;
      -C) git_folder="${words[$((j + 1))]:-}"; j=$((j + 2)); continue ;;
      --git-dir|--work-tree|--namespace) j=$((j + 2)); continue ;;
      -*) ;;
      *) sub="$word"; sub_at=$j; break ;;
    esac
    j=$((j + 1))
  done
  case "$sub" in
    commit) check_git_commit ;;
    merge) has_word '^--no-veri' && ask "this git merge skips the pre-merge-commit hook (--no-verify)" ;;
    config) check_git_config ;;
  esac
}

check_qa_lock() { # $1 = lock or clear, $2 = the stage id
  local gitdir
  case "$1" in lock|clear) ;; *) return 0 ;; esac
  [[ $2 =~ ^[SC][0-9]{2,3}[a-z]?$ ]] || return 0
  gitdir="$(git -C "$root" rev-parse --git-dir 2>/dev/null)" || return 0
  case "$gitdir" in /*) ;; *) gitdir="$root/$gitdir" ;; esac
  [ -f "$gitdir/solo-qa/$2/files.sha" ] || return 0
  if [ "$1" = lock ]; then
    ask "this replaces the active QA lock of $2 (new or changed QA tests)"
  elif [ -z "$(git -C "$root" log -1 -E --format=%H --grep="^Solo-(Stage|Slice): $2\$" 2>/dev/null)" ]; then
    ask "this clears the QA lock of $2 before its stage commit exists"
  fi
}

check_simple_command() {
  local word target k mentioned=""
  read -ra words <<< "$1"
  count=${#words[@]}
  find_command_word
  name="${words[$start]:-}"; base="${name##*/}"
  case "$base" in
    bash|sh|zsh) case "${words[$((start + 1))]:-}" in *qa-lock.sh) start=$((start + 1)); name="${words[$start]}"; base=qa-lock.sh ;; esac ;;
  esac
  git_folder=""
  remember_command_state "$1"

  k=0
  while [ "$k" -lt "$count" ]; do
    word="${words[$k]}"
    case "$word" in
      SOLO_GATE_SKIP=*)
        if [ "$k" -lt "$start" ] || [ "$base" = export ]; then ask "this command skips the quality gate (SOLO_GATE_SKIP)"; fi ;;
      *'>'*)
        target="${word#*>}"; target="${target#>}"; target="${target#|}"
        [ -n "$target" ] || target="${words[$((k + 1))]:-}"
        [[ $target =~ $gate_path ]] && ask "this command writes to a gate file ($target)" ;;
    esac
    [ -z "$mentioned" ] && [[ $word =~ $gate_path ]] && mentioned="$word"
    k=$((k + 1))
  done

  sub=""
  if [ "$base" = git ]; then
    check_git_command
  elif ! is_reading "$base"; then
    for word in "${words[@]}"; do
      case "$word" in *[Cc][Oo][Rr][Ee].[Hh][Oo][Oo][Kk][Ss][Pp][Aa][Tt][Hh]*) check_hooks_path "?"; break ;; esac
    done
  fi
  [ "$base" = qa-lock.sh ] && check_qa_lock "${words[$((start + 1))]:-}" "${words[$((start + 2))]:-}"
  if [ -n "$mentioned" ] && ! is_safe_with_gate_file; then
    ask "this command can change a gate file ($(printf '%s' "$mentioned" | tr '\036\037' '> ' | tr -d '\035'))"
  fi
}

case "$tool" in
  Bash)
    cmd="$(field '.tool_input.command' command)"
    [ -n "$cmd" ] || exit 0
    # LC_ALL=C: awk reads bytes; a UTF-8 text does not stop it. When awk fails, the guard asks.
    segments="$(printf '%s\n' "$cmd" | GUARD_ROOT="$root" LC_ALL=C awk "$split_commands_awk" 2>/dev/null)" ||
      ask "the guard cannot read this command"
    while IFS= read -r segment; do
      check_simple_command "$segment"
    done <<< "$segments"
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
