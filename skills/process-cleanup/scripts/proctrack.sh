#!/usr/bin/env bash
# proctrack.sh: remember the background processes an AI coding agent starts, and stop only those.
#
#   proctrack.sh run [--session S] -- <command...>   start a command in the background and record it
#   proctrack.sh snapshot --session S                remember which matching processes exist now
#   proctrack.sh collect  --session S                record matching processes that appeared since snapshot
#   proctrack.sh list     [--session S]              show recorded processes and whether they still run
#   proctrack.sh cleanup  [--dry-run] [--session S] [--agent-pid P] [--dead-agents] [--all]
#   proctrack.sh hook <start|pre|post|end>           agent hook adapter: reads hook JSON on stdin
#
# Safety rules:
#   - Only PIDs written to the state file are ever signalled (plus their own child processes).
#   - A PID is signalled only if its start time still equals the recorded start time (PID reuse guard).
#   - Auto-detection (snapshot/collect) only records processes that match PROCTRACK_PATTERN, appeared
#     during the tool call, and descend from the agent process or were orphaned to PID 1.
#
# Env:
#   PROCTRACK_DIR      state dir (default ${XDG_STATE_HOME:-$HOME/.local/state}/proctrack)
#   PROCTRACK_PATTERN  extended regex for auto-detected commands (see DEFAULT_PATTERN)
#   PROCTRACK_SESSION  default session id (default: "manual")
#   PROCTRACK_AGENT_PID  override the detected agent process id
set -u

DIR="${PROCTRACK_DIR:-${XDG_STATE_HOME:-$HOME/.local/state}/proctrack}"
DEFAULT_PATTERN='--remote-debugging-port|(^|[ /])vite( |$)|webpack( |-dev-server)|next dev|nuxt dev|http\.server|http-server|live-server|parcel|astro dev|(npm|pnpm|yarn|bun) (run )?(dev|start|serve|preview)|esbuild .*--serve|playwright|chromedriver'
PATTERN="${PROCTRACK_PATTERN:-$DEFAULT_PATTERN}"
mkdir -p "$DIR"

die() { echo "proctrack: $*" >&2; exit 2; }
lstart() { ps -o lstart= -p "$1" 2>/dev/null | sed 's/^ *//;s/ *$//'; }
alive_same() { local now; now="$(lstart "$1")"; [ -n "$now" ] && [ "$now" = "$2" ]; }

# Nearest ancestor of this script that is not a shell: the agent (or terminal) that ran us.
agent_pid() {
  if [ -n "${PROCTRACK_AGENT_PID:-}" ]; then echo "$PROCTRACK_AGENT_PID"; return; fi
  local p=$$ comm
  while [ "$p" -gt 1 ] 2>/dev/null; do
    p="$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' ')"
    [ -z "$p" ] && break
    comm="$(basename "$(ps -o comm= -p "$p" 2>/dev/null)" 2>/dev/null)"
    case "${comm#-}" in sh|bash|zsh|dash|fish|ksh|env|timeout|nohup|"") continue ;; *) echo "$p"; return ;; esac
  done
  echo 0
}

is_descendant() { # pid ancestor
  local p="$1"
  while [ -n "$p" ] && [ "$p" -gt 1 ] 2>/dev/null; do
    [ "$p" = "$2" ] && return 0
    p="$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' ')"
  done
  return 1
}

children() { ps -Ao pid=,ppid= | awk -v p="$1" '$2==p {print $1}'; }
descendants() { local c; for c in $(children "$1"); do descendants "$c"; echo "$c"; done; }

record() { # pid session agentpid how command
  local st; st="$(lstart "$1")"
  [ -z "$st" ] && return 1
  grep -q "^$1	$st	" "$DIR/records.tsv" 2>/dev/null && return 0
  printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$1" "$st" "$3" "$2" "$4" "$5" >> "$DIR/records.tsv"
}

matching_pids() { ps -Ao pid=,command= | grep -E -- "$PATTERN" | grep -v -E 'proctrack\.sh|grep -E' | awk '{print $1}' | sort -n; }

session=""; given=0; dry=0; agent=""; dead=0; all=0
cmd="${1:-}"; [ -n "$cmd" ] && shift
while [ $# -gt 0 ]; do
  case "$1" in
    --session) session="$2"; given=1; shift 2 ;;
    --dry-run) dry=1; shift ;;
    --agent-pid) agent="$2"; shift 2 ;;
    --dead-agents) dead=1; shift ;;
    --all) all=1; shift ;;
    --) shift; break ;;
    *) break ;;
  esac
done
session="${session:-${PROCTRACK_SESSION:-manual}}"

case "$cmd" in
  run)
    case "${1:-}" in -h|--help) echo "usage: track.sh [--session S] -- <command...>"; exit 0 ;; esac
    [ $# -gt 0 ] || die "usage: proctrack.sh run [--session S] -- <command...>"
    log="$DIR/$(date +%Y%m%d-%H%M%S)-$$.log"
    nohup "$@" > "$log" 2>&1 < /dev/null &
    pid=$!
    sleep 0.2
    record "$pid" "$session" "$(agent_pid)" run "$*" || die "process exited immediately; see $log"
    echo "started pid $pid (session $session), output: $log"
    ;;
  snapshot)
    matching_pids > "$DIR/$session.before"
    ;;
  collect)
    before="$DIR/$session.before"
    [ -f "$before" ] || : > "$before"
    a="$(agent_pid)"
    for pid in $(matching_pids | comm -13 "$before" -); do
      ppid="$(ps -o ppid= -p "$pid" 2>/dev/null | tr -d ' ')"
      if [ "$ppid" = 1 ] || is_descendant "$pid" "$a"; then
        record "$pid" "$session" "$a" auto "$(ps -o command= -p "$pid" | cut -c1-300)"
      fi
    done
    rm -f "$before"
    ;;
  list)
    [ -f "$DIR/records.tsv" ] || { echo "(nothing recorded)"; exit 0; }
    while IFS='	' read -r pid st ap ses how command; do
      [ "$given" = 0 ] || [ "$ses" = "$session" ] || continue
      if alive_same "$pid" "$st"; then state=running; else state=gone; fi
      printf '%-7s %-8s agent=%-7s session=%-12s %-5s %s\n' "$pid" "$state" "$ap" "$ses" "$how" "$command"
    done < "$DIR/records.tsv"
    ;;
  cleanup)
    [ -f "$DIR/records.tsv" ] || { echo "nothing recorded"; exit 0; }
    keep="$DIR/records.tsv.keep"; : > "$keep"
    killed=0
    while IFS='	' read -r pid st ap ses how command; do
      select=0
      [ "$all" = 1 ] && select=1
      [ "$ses" = "$session" ] && select=1
      [ -n "$agent" ] && [ "$ap" = "$agent" ] && select=1
      if [ "$dead" = 1 ] && [ "$ap" != 0 ] && ! kill -0 "$ap" 2>/dev/null; then select=1; fi
      if ! alive_same "$pid" "$st"; then continue; fi        # already gone or PID reused: drop record
      if [ "$select" = 0 ]; then printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$pid" "$st" "$ap" "$ses" "$how" "$command" >> "$keep"; continue; fi
      kids="$(descendants "$pid")"
      if [ "$dry" = 1 ]; then
        echo "would stop $pid ($command)${kids:+ and children $(echo $kids)}"
        printf '%s\t%s\t%s\t%s\t%s\t%s\n' "$pid" "$st" "$ap" "$ses" "$how" "$command" >> "$keep"
        continue
      fi
      kill -TERM $kids "$pid" 2>/dev/null
      for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$pid" 2>/dev/null || break; sleep 0.2; done
      if kill -0 "$pid" 2>/dev/null; then kill -KILL $kids "$pid" 2>/dev/null; fi
      echo "stopped $pid ($command)"
      killed=$((killed + 1))
    done < "$DIR/records.tsv"
    mv "$keep" "$DIR/records.tsv"
    [ "$dry" = 1 ] || echo "stopped $killed process(es)"
    ;;
  hook)
    phase="${1:-}"
    input="$(cat | tr -d '\n')"
    # session_id (Claude Code, Codex, Gemini CLI), sessionId (Copilot), conversation_id (Cursor)
    sid=""
    for f in session_id sessionId conversation_id; do
      [ -n "$sid" ] || sid="$(printf '%s' "$input" | sed -n "s/.*\"$f\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p")"
    done
    sid="${sid:-${PROCTRACK_SESSION:-manual}}"
    case "$phase" in
      pre) "$0" snapshot --session "$sid" ;;
      post) "$0" collect --session "$sid" ;;
      end) "$0" cleanup --session "$sid" --agent-pid "$(agent_pid)" >/dev/null ;;
      start) "$0" cleanup --dead-agents >/dev/null ;;
      *) die "hook phase must be start, pre, post or end" ;;
    esac
    exit 0
    ;;
  *)
    sed -n '2,24p' "$0" | sed 's/^# \{0,1\}//'
    [ -z "$cmd" ] && exit 0 || exit 2
    ;;
esac
