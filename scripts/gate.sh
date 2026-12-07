#!/usr/bin/env bash
# solo gate — every check must pass before a commit. Git's pre-commit hook (.githooks/pre-commit)
# runs this script before every commit in the repo.
# Keep one `run` line for each check that the stack has; delete the others.
# A compound command goes in quotes: run tests bash -c 'cd api && npm test'
set -uo pipefail
cd "$(dirname "$0")/.."

# The time limit of each check, in seconds. A check that runs longer fails: the gate stops it and
# all of its child processes. Change it here, or for one run: SOLO_GATE_LIMIT=<seconds>.
limit="${SOLO_GATE_LIMIT:-300}"

# Runs a command in a process group of its own. At the limit, it stops the full group (a test
# runner starts child processes) and exits with 124. macOS has no `timeout`: perl does it.
run_with_limit() {
  perl -e '
    my $limit = shift;
    my $pid = fork;
    die "fork: $!\n" unless defined $pid;
    if ($pid == 0) { setpgrp(0, 0); exec { $ARGV[0] } @ARGV; print STDERR "$ARGV[0]: $!\n"; exit 127 }
    setpgrp($pid, $pid);
    $SIG{ALRM} = sub {
      kill "TERM", -$pid; sleep 2; kill "KILL", -$pid;
      print "the check ran more than $limit s: the gate stopped it\n";
      exit 124;
    };
    alarm $limit;
    waitpid $pid, 0;
    exit($? & 127 ? 128 + ($? & 127) : $? >> 8);
  ' "$limit" "$@"
}

fail=0
run() {
  local name="$1"
  shift
  local out
  if out="$(run_with_limit "$@" 2>&1)"; then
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
