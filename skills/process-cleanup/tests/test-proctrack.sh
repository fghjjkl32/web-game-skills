#!/usr/bin/env bash
# Real-process test for proctrack.sh: launches dummy servers, feeds hook JSON, and checks that
# only the agent's processes are stopped while unrelated ones survive. Also covers two agents on
# one machine, agent command lines that contain dev-server words, orphans outside the project,
# rows written before 0.2.0 and a record whose command changed.
# Run: bash skills/process-cleanup/tests/test-proctrack.sh   (macOS bash 3.2 or Linux bash)
# shellcheck disable=SC2015 # 'check && ok || bad' is intended: ok/bad never fail
set -u
HERE="$(cd "$(dirname "$0")" && pwd)"
PT="$HERE/../scripts/proctrack.sh"
TRACK="$HERE/../scripts/track.sh"
CLEANUP="$HERE/../scripts/cleanup.sh"
PROCTRACK_DIR="$(mktemp -d)"
PROJ="$(mktemp -d)"   # stands in for the agent's project folder
OUT="$(mktemp -d)"    # some other folder on the machine
export PROCTRACK_DIR
unset PROCTRACK_SESSION PROCTRACK_PATTERN
cd "$PROJ" || exit 2
fail=0
reap=()
ok() { echo "PASS $*"; }
bad() { echo "FAIL $*"; fail=1; }
alive() { kill -0 "$1" 2>/dev/null; }
st_of() { ps -o lstart= -p "$1" | sed 's/^ *//;s/ *$//'; }
finish() { for p in "${reap[@]}"; do kill "$p" 2>/dev/null; done; wait 2>/dev/null; rm -rf "$PROCTRACK_DIR" "$PROJ" "$OUT"; }
trap finish EXIT
n=0
# orphan DIR CMD...: start CMD detached (parent becomes PID 1) with cwd DIR; prints its pid.
orphan() {
  local dir="$1"; shift; n=$((n + 1))
  ( cd "$dir" || exit 1; "$@" >/dev/null 2>&1 < /dev/null & echo $! > "$PROCTRACK_DIR/o$n.pid" ) >/dev/null 2>&1
  sleep 0.2; cat "$PROCTRACK_DIR/o$n.pid"
}
rec="$PROCTRACK_DIR/records.tsv"
recorded() { grep -q "^$1	" "$rec" 2>/dev/null; }

echo "== hooks: one agent session"
# 1. Unrelated matching process that existed before the tool call.
python3 -m http.server 0 --bind 127.0.0.1 >/dev/null 2>&1 &
before=$!; reap+=("$before")

# 2. A stand-in for the agent process.
sleep 600 &
agent=$!; reap+=("$agent")
export PROCTRACK_AGENT_PID="$agent"

echo '{"session_id":"t1","hook_event_name":"PreToolUse","tool_name":"Bash"}' | "$PT" hook pre

# The agent's tool call starts a detached dev server in the project (orphaned to PID 1), which is
# what `nohup cmd &` inside an agent shell produces.
server_pid="$(orphan "$PROJ" python3 -m http.server 0 --bind 127.0.0.1)"; reap+=("$server_pid")
# An orphaned server whose cwd is outside the project: someone else's. Must not be recorded.
outside="$(orphan "$OUT" python3 -m http.server 0 --bind 127.0.0.1)"; reap+=("$outside")
# Agent CLI processes whose prompt mentions a dev server. Must not be recorded.
fake_claude="$(orphan "$PROJ" bash -c 'exec -a claude perl -e "sleep(600)" -- -p "make a game, then npm run dev and vite"')"; reap+=("$fake_claude")
fake_node="$(orphan "$PROJ" bash -c 'exec -a node perl -e "sleep(600)" /opt/lib/node_modules/@anthropic-ai/claude-code/cli.js -p "npm run dev"')"; reap+=("$fake_node")
# A long command line with "npm run dev" far from the start. Must not match.
long_cmd="$(orphan "$PROJ" perl -e 'sleep(600)' 1 2 3 4 5 6 7 8 9 "npm run dev")"; reap+=("$long_cmd")

# 3. Unrelated matching process started in the same window by someone else
#    (a child of this test shell: not orphaned, not under the agent). Must not be recorded.
python3 -m http.server 0 --bind 127.0.0.1 >/dev/null 2>&1 &
during=$!; reap+=("$during")
sleep 0.5

echo '{"session_id":"t1","hook_event_name":"PostToolUse","tool_name":"Bash"}' | "$PT" hook post

# 4. A process started through the launcher.
out="$("$TRACK" --session t1 -- sleep 601)"
tracked="$(echo "$out" | sed -n 's/started pid \([0-9]*\).*/\1/p')"; reap+=("$tracked")
[ -n "$tracked" ] && ok "track.sh started pid $tracked" || bad "track.sh output: $out"

"$PT" list
recorded "$server_pid" && ok "agent server $server_pid recorded" || bad "agent server not recorded"
recorded "$before" && bad "pre-existing process recorded" || ok "pre-existing process not recorded"
recorded "$during" && bad "unrelated process recorded" || ok "unrelated process not recorded"
recorded "$outside" && bad "orphan outside the project recorded" || ok "orphan outside the project not recorded"
recorded "$fake_claude" && bad "agent CLI with dev words in prompt recorded" || ok "agent CLI (claude) not recorded"
recorded "$fake_node" && bad "node running an agent CLI recorded" || ok "node running an agent CLI not recorded"
recorded "$long_cmd" && bad "pattern deep in a long command line matched" || ok "pattern deep in a long command line ignored"
ps -o command= -p "$fake_claude" | grep -q 'npm run dev' && ok "fake agent command line contains npm run dev" || bad "fake agent command line not as expected"

# 5. PID-reuse guard: a forged record for the unrelated process with a wrong start time.
printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$during" "Thu Jan  1 00:00:00 1970" "$agent" t1 forged forged "$(st_of "$agent")" >> "$rec"

# 6. Dry run stops nothing.
"$PT" cleanup --dry-run --session t1
alive "$server_pid" && alive "$tracked" && ok "dry run kept processes" || bad "dry run killed something"

# 7. Session end hook.
echo '{"session_id":"t1","hook_event_name":"SessionEnd"}' | "$PT" hook end
sleep 0.5
alive "$server_pid" && bad "agent server $server_pid still running" || ok "agent server $server_pid stopped"
alive "$tracked" && bad "tracked $tracked still running" || ok "tracked $tracked stopped"
alive "$before" && ok "pre-existing $before survived" || bad "pre-existing $before was killed"
alive "$during" && ok "unrelated $during survived (forged record ignored)" || bad "unrelated $during was killed"
alive "$outside" && ok "outside orphan $outside survived" || bad "outside orphan $outside was killed"
alive "$fake_claude" && alive "$fake_node" && ok "fake agent processes survived" || bad "a fake agent process was killed"
alive "$agent" && ok "agent stand-in survived" || bad "agent stand-in was killed"

echo "== two agents on one machine, default sessions"
sleep 600 & agent_a=$!; reap+=("$agent_a")
sleep 600 & agent_b=$!; reap+=("$agent_b")
out_a="$(PROCTRACK_AGENT_PID="$agent_a" "$TRACK" -- python3 -m http.server 0 --bind 127.0.0.1)"
srv_a="$(echo "$out_a" | sed -n 's/started pid \([0-9]*\).*/\1/p')"; reap+=("$srv_a")
out_b="$(PROCTRACK_AGENT_PID="$agent_b" "$TRACK" -- python3 -m http.server 0 --bind 127.0.0.1)"
srv_b="$(echo "$out_b" | sed -n 's/started pid \([0-9]*\).*/\1/p')"; reap+=("$srv_b")
ses_a="$(echo "$out_a" | sed -n 's/.*(session \([^)]*\)).*/\1/p')"
ses_b="$(echo "$out_b" | sed -n 's/.*(session \([^)]*\)).*/\1/p')"
case "$ses_a" in "agent-$agent_a-"*) ok "default session $ses_a derived from agent" ;; *) bad "default session is '$ses_a'" ;; esac
[ -n "$ses_b" ] && [ "$ses_a" != "$ses_b" ] && ok "two agents got different sessions" || bad "sessions collide: $ses_a / $ses_b"

PROCTRACK_AGENT_PID="$agent_a" "$CLEANUP" --dead-agents > /dev/null
alive "$srv_a" && alive "$srv_b" && ok "--dead-agents with both agents alive stopped nothing" || bad "--dead-agents stopped a live agent's server"
PROCTRACK_AGENT_PID="$agent_a" "$CLEANUP" > /dev/null
sleep 0.3
alive "$srv_a" && bad "agent A's server survived its own cleanup" || ok "agent A's cleanup stopped its server"
alive "$srv_b" && ok "agent B's server survived agent A's cleanup" || bad "agent A's cleanup stopped agent B's server"
kill "$agent_b"; wait "$agent_b" 2>/dev/null
PROCTRACK_AGENT_PID="$agent_a" "$CLEANUP" --dead-agents > /dev/null
sleep 0.3
alive "$srv_b" && bad "dead agent B's server not cleaned" || ok "dead agent B's server cleaned by --dead-agents"

echo "== rows written before 0.2.0 (six columns, no agent start time)"
old="$(orphan "$PROJ" sleep 603)"; reap+=("$old")
printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$old" "$(st_of "$old")" 999999 legacy run "sleep 603" >> "$rec"
"$CLEANUP" --dead-agents > /dev/null
sleep 0.2
alive "$old" && recorded "$old" && ok "old row kept by --dead-agents" || bad "old row was stopped or dropped by --dead-agents"
"$PT" list | grep "^$old " | grep -q '(old)' && ok "list marks the old row" || bad "list does not mark the old row"
"$CLEANUP" > /dev/null
alive "$old" && ok "old row kept by default cleanup" || bad "old row stopped by default cleanup"
"$CLEANUP" --session legacy > /dev/null
sleep 0.3
alive "$old" && bad "old row not stopped by explicit --session" || ok "old row stopped by explicit --session"

echo "== command changed since it was recorded"
other="$(orphan "$PROJ" sleep 604)"; reap+=("$other")
printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$other" "$(st_of "$other")" "$agent" t5 run "node vite --port 5400" "$(st_of "$agent")" >> "$rec"
msg="$("$CLEANUP" --session t5)"
alive "$other" && ok "process whose command changed survived" || bad "process whose command changed was killed"
echo "$msg" | grep -q "skipped $other" && ok "cleanup reported the skip" || bad "no skip message: $msg"

echo "== free port"
port="$("$PT" free-port)"
[ "$port" -ge 5400 ] 2>/dev/null && [ "$port" -le 5999 ] && ok "free-port gave $port" || bad "free-port gave '$port'"
"$PT" --help | grep -q -- '--all: EVERY record' && ok "help warns about --all" || bad "help has no --all warning"

[ "$fail" = 0 ] && echo "ALL PASS" || { echo "SOME FAILED"; exit 1; }
