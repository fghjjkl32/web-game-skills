#!/usr/bin/env bash
# Real-process test for proctrack.sh: launches dummy servers, feeds hook JSON, and checks that
# only the agent's processes are stopped while unrelated ones survive.
# Run: bash skills/process-cleanup/tests/test-proctrack.sh
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
PT="$HERE/../scripts/proctrack.sh"
PROCTRACK_DIR="$(mktemp -d)"
export PROCTRACK_DIR
fail=0
reap=()
ok() { echo "PASS $*"; }
bad() { echo "FAIL $*"; fail=1; }
alive() { kill -0 "$1" 2>/dev/null; }
finish() { for p in "${reap[@]}"; do kill "$p" 2>/dev/null; done; rm -rf "$PROCTRACK_DIR"; }
trap finish EXIT

# 1. Unrelated matching process that existed before the tool call.
python3 -m http.server 0 --bind 127.0.0.1 >/dev/null 2>&1 &
before=$!; reap+=("$before")

# 2. A stand-in for the agent process.
sleep 600 &
agent=$!; reap+=("$agent")
export PROCTRACK_AGENT_PID="$agent"

echo '{"session_id":"t1","hook_event_name":"PreToolUse","tool_name":"Bash"}' | "$PT" hook pre

# The agent's tool call starts a detached dev server (orphaned to PID 1), which is what
# `nohup cmd &` inside an agent shell produces.
( python3 -m http.server 0 --bind 127.0.0.1 >/dev/null 2>&1 & echo $! > "$PROCTRACK_DIR/agent-server.pid" )
sleep 0.5
server="$(cat "$PROCTRACK_DIR/agent-server.pid")"; reap+=("$server")

# 3. Unrelated matching process started in the same window by someone else
#    (a child of this test shell: not orphaned, not under the agent). Must not be recorded.
python3 -m http.server 0 --bind 127.0.0.1 >/dev/null 2>&1 &
during=$!; reap+=("$during")
sleep 0.5

echo '{"session_id":"t1","hook_event_name":"PostToolUse","tool_name":"Bash"}' | "$PT" hook post

# 4. A process started through the launcher.
out="$("$HERE/../scripts/track.sh" --session t1 -- sleep 601)"
tracked="$(echo "$out" | sed -n 's/started pid \([0-9]*\).*/\1/p')"; reap+=("$tracked")
[ -n "$tracked" ] && ok "track.sh started pid $tracked" || bad "track.sh output: $out"

"$PT" list
rec="$PROCTRACK_DIR/records.tsv"
grep -q "^$server	" "$rec" && ok "agent server $server recorded" || bad "agent server not recorded"
grep -q "^$before	" "$rec" && bad "pre-existing process recorded" || ok "pre-existing process not recorded"
grep -q "^$during	" "$rec" && bad "unrelated process recorded" || ok "unrelated process not recorded"

# 5. PID-reuse guard: a forged record for the unrelated process with a wrong start time.
printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$during" "Thu Jan  1 00:00:00 1970" "$agent" t1 forged forged >> "$rec"

# 6. Dry run stops nothing.
"$PT" cleanup --dry-run --session t1
alive "$server" && alive "$tracked" && ok "dry run kept processes" || bad "dry run killed something"

# 7. Session end hook.
echo '{"session_id":"t1","hook_event_name":"SessionEnd"}' | "$PT" hook end
sleep 0.5
alive "$server" && bad "agent server $server still running" || ok "agent server $server stopped"
alive "$tracked" && bad "tracked $tracked still running" || ok "tracked $tracked stopped"
alive "$before" && ok "pre-existing $before survived" || bad "pre-existing $before was killed"
alive "$during" && ok "unrelated $during survived (forged record ignored)" || bad "unrelated $during was killed"
alive "$agent" && ok "agent stand-in survived" || bad "agent stand-in was killed"

# 8. --dead-agents: a record whose agent has exited gets cleaned on the next start.
sleep 602 &
orphan=$!; reap+=("$orphan")
printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$orphan" "$(ps -o lstart= -p "$orphan" | sed 's/^ *//;s/ *$//')" 999999 t2 run "sleep 602" >> "$rec"
"$PT" cleanup --dead-agents > /dev/null
sleep 0.3
alive "$orphan" && bad "dead-agent record not cleaned" || ok "dead-agent record cleaned"

[ "$fail" = 0 ] && echo "ALL PASS" || { echo "SOME FAILED"; exit 1; }
