#!/usr/bin/env bash
# proctrack.sh: remember the background processes an AI coding agent starts, and stop only those.
#
#   proctrack.sh run [--session S] -- <command...>   start a command in the background and record it
#   proctrack.sh snapshot [--session S]              remember which matching processes exist now
#   proctrack.sh collect  [--session S]              record matching processes that appeared since snapshot
#   proctrack.sh list     [--session S]              show recorded processes and whether they still run
#   proctrack.sh cleanup  [--dry-run] [--session S] [--agent-pid P] [--dead-agents] [--all]
#                         no selector: stop only what the calling agent recorded (same agent pid and
#                         agent start time). --dead-agents: records whose agent has exited.
#                         --all: EVERY record, including other agents' and other sessions' processes.
#   proctrack.sh free-port [LOW HIGH]                print a random free TCP port (default 5400-5999)
#   proctrack.sh hook <start|pre|post|end>           agent hook adapter: reads hook JSON on stdin
#
# Safety rules:
#   - Only PIDs written to the state file are ever signalled (plus their own child processes).
#   - A PID is signalled only if its start time still equals the recorded start time and its
#     executable name (first word of its command line) still equals the recorded one.
#   - Every record carries the agent's pid and start time. Without --session the session id is
#     agent-<pid>-<start hash>, so two agents on one machine never share a session.
#   - Agent CLIs, shells and ancestors of the caller are never recorded or signalled by pattern.
#     PROCTRACK_PATTERN is matched against the first words of a command line, not the whole line.
#   - Auto-detection (snapshot/collect) only records processes that appeared during the tool call
#     and descend from the agent, or were orphaned to PID 1 with a cwd inside the project folder.
#
# Env:
#   PROCTRACK_DIR        state dir (default ${XDG_STATE_HOME:-$HOME/.local/state}/proctrack)
#   PROCTRACK_PATTERN    extended regex for auto-detected commands (see DEFAULT_PATTERN)
#   PROCTRACK_SESSION    session id (default: agent-<agent pid>-<agent start hash>)
#   PROCTRACK_AGENT_PID  override the detected agent process id
set -u

DIR="${PROCTRACK_DIR:-${XDG_STATE_HOME:-$HOME/.local/state}/proctrack}"
REC="$DIR/records.tsv"
TAB="$(printf '\t')"
DEFAULT_PATTERN='--remote-debugging-port|(^|[ /])vite( |$)|webpack( |-dev-server)|next dev|nuxt dev|http\.server|http-server|live-server|parcel|astro dev|(npm|pnpm|yarn|bun) (run )?(dev|start|serve|preview)|esbuild .*--serve|playwright|chromedriver'
PATTERN="${PROCTRACK_PATTERN:-$DEFAULT_PATTERN}"
FULL_PATTERN='--remote-debugging-port' # browsers put this flag anywhere in a long argument list
HEAD_WORDS=8                           # PATTERN is matched against this many leading words
mkdir -p "$DIR"

die() { echo "proctrack: $*" >&2; exit 2; }
lstart() { ps -o lstart= -p "$1" 2>/dev/null | sed 's/^ *//;s/ *$//'; }
alive_same() { local now; now="$(lstart "$1")"; [ -n "$now" ] && [ "$now" = "$2" ]; }
cmdline() { ps -o command= -p "$1" 2>/dev/null | tr '\t\n' '  ' | cut -c1-300; }
exe_of() { local w="${1%% *}"; w="${w##*/}"; echo "${w#-}"; }
hash_of() { printf '%s' "$1" | cksum | awk '{print $1}'; }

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
is_ancestor_of_me() { is_descendant $$ "$1"; }

children() { ps -Ao pid=,ppid= | awk -v p="$1" '$2==p {print $1}'; }
descendants() { local c; for c in $(children "$1"); do descendants "$c"; echo "$c"; done; }

# Current working directory of a process, physical path.
proc_cwd() {
  if [ -e "/proc/$1/cwd" ]; then readlink "/proc/$1/cwd" 2>/dev/null
  else lsof -a -p "$1" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p' | head -n 1; fi
}
project_dir() {
  local top; top="$(git rev-parse --show-toplevel 2>/dev/null)"
  (cd "${top:-$PWD}" 2>/dev/null && pwd -P)
}
inside_dir() { # path dir
  [ -n "$1" ] && [ -n "$2" ] || return 1
  case "$1/" in "$2"/*) return 0 ;; esac
  return 1
}

# A crude lock so parallel agents do not lose each other's rows when the file is rewritten.
lock() {
  local i=0 holder
  while ! mkdir "$DIR/lock.d" 2>/dev/null; do
    holder="$(cat "$DIR/lock.d/pid" 2>/dev/null)"
    if [ -n "$holder" ] && ! kill -0 "$holder" 2>/dev/null; then rm -rf "$DIR/lock.d"; continue; fi
    i=$((i + 1)); [ "$i" -gt 100 ] && return 1
    sleep 0.1
  done
  echo $$ > "$DIR/lock.d/pid"
}
unlock() { rm -rf "$DIR/lock.d"; }

# Row: pid, start, agent pid, session, how, command, agent start. Rows written before 0.2.0 have
# only the first six columns; their agent start is unknown, so --dead-agents never selects them.
row() { printf '%s\t%s\t%s\t%s\t%s\t%s\t%s\n' "$1" "$2" "$3" "$4" "$5" "${6:--}" "$7"; }

record() { # pid session agentpid how command agentstart
  local st; st="$(lstart "$1")"
  [ -z "$st" ] && return 1
  grep -q "^$1$TAB$st$TAB" "$REC" 2>/dev/null && return 0
  local locked=0; lock && locked=1
  row "$1" "$st" "$3" "$2" "$4" "$(printf '%s' "$5" | tr '\t\n' '  ')" "$6" >> "$REC"
  [ "$locked" = 1 ] && unlock
  return 0
}

# PIDs whose command matches PATTERN in its first HEAD_WORDS words (or FULL_PATTERN anywhere),
# excluding ancestors of this script, shells and agent CLIs. Pattern text in an agent's prompt
# deep in its command line therefore never matches.
matching_pids() {
  ps -Ao pid=,ppid=,command= 2>/dev/null | PT_SELF=$$ PT_PAT="$PATTERN" PT_FULL="$FULL_PATTERN" PT_WORDS="$HEAD_WORDS" awk '
    { pid = $1; par[pid] = $2; line = $0
      sub(/^[ \t]*[0-9]+[ \t]+[0-9]+[ \t]*/, "", line); cmd[pid] = line; order[++n] = pid }
    END {
      pat = ENVIRON["PT_PAT"]; full = ENVIRON["PT_FULL"]; nwords = ENVIRON["PT_WORDS"] + 0
      p = ENVIRON["PT_SELF"]
      while (p != "" && p + 0 > 1 && !(p in anc)) { anc[p] = 1; p = par[p] }
      for (i = 1; i <= n; i++) {
        pid = order[i]; c = cmd[pid]
        if (pid in anc || c == "") continue
        nw = split(c, w, /[ \t]+/)
        a0 = w[1]; sub(/.*\//, "", a0); sub(/^-/, "", a0)
        if (a0 ~ /^(sh|bash|zsh|dash|ksh|fish|tcsh|csh|claude|codex|gemini|cursor-agent|copilot|aider)$/) continue
        agentish = 0
        for (j = 2; j <= 5 && j <= nw; j++)
          if (w[j] ~ /claude-code|@anthropic-ai\/|@openai\/codex|(^|\/)codex(\.js)?$|gemini-cli|@google\/gemini|cursor-agent|copilot|aider/) agentish = 1
        if (agentish) continue
        head = w[1]
        for (j = 2; j <= nwords && j <= nw; j++) head = head " " w[j]
        if (head ~ pat || (full != "" && c ~ full)) print pid
      }
    }' | sort
}

session=""; given=0; dry=0; agent=""; dead=0; all=0
cmd="${1:-}"; [ -n "$cmd" ] && shift
while [ $# -gt 0 ]; do
  case "$1" in
    --session) session="$2"; given=1; shift 2 ;;
    --dry-run) dry=1; shift ;;
    --agent-pid) agent="$2"; shift 2 ;;
    --dead-agents) dead=1; shift ;;
    --all) all=1; shift ;;
    -h|--help) [ "$cmd" = run ] && { echo "usage: track.sh [--session S] -- <command...>"; exit 0; }; cmd=help; shift ;;
    --) shift; break ;;
    *) break ;;
  esac
done
[ -z "$session" ] && [ -n "${PROCTRACK_SESSION:-}" ] && { session="$PROCTRACK_SESSION"; given=1; }
me="$(agent_pid)"; me_st="$(lstart "$me")"
default_session="agent-$me-$(hash_of "$me_st")"
session="${session:-$default_session}"

case "$cmd" in
  run)
    [ $# -gt 0 ] || die "usage: proctrack.sh run [--session S] -- <command...>"
    log="$DIR/$(date +%Y%m%d-%H%M%S)-$$.log"
    nohup "$@" > "$log" 2>&1 < /dev/null &
    pid=$!
    sleep 0.2
    # Wait until the process title settles (npm/npx rename themselves after start) so the
    # recorded executable name matches what cleanup sees later.
    prev="$(cmdline "$pid")"; same=0
    for _ in 1 2 3 4 5 6 7 8; do
      [ "$same" -ge 2 ] && break
      sleep 0.1; now="$(cmdline "$pid")"
      if [ "$now" = "$prev" ]; then same=$((same + 1)); else same=0; prev="$now"; fi
    done
    [ -n "$prev" ] || die "process exited immediately; see $log"
    record "$pid" "$session" "$me" run "$prev" "$me_st" || die "process exited immediately; see $log"
    echo "started pid $pid (session $session), output: $log"
    ;;
  snapshot)
    matching_pids > "$DIR/$session.before"
    ;;
  collect)
    before="$DIR/$session.before"
    [ -f "$before" ] || : > "$before"
    proj="$(project_dir)"
    for pid in $(matching_pids | comm -13 "$before" -); do
      ppid="$(ps -o ppid= -p "$pid" 2>/dev/null | tr -d ' ')"
      take=0
      if is_descendant "$pid" "$me"; then take=1
      elif [ "$ppid" = 1 ] && inside_dir "$(proc_cwd "$pid")" "$proj"; then take=1; fi
      [ "$take" = 1 ] && record "$pid" "$session" "$me" auto "$(cmdline "$pid")" "$me_st"
    done
    rm -f "$before"
    ;;
  list)
    [ -f "$REC" ] || { echo "(nothing recorded)"; exit 0; }
    while IFS="$TAB" read -r pid st ap ses how command ast; do
      [ -n "$pid" ] || continue
      [ "$given" = 0 ] || [ "$ses" = "$session" ] || continue
      if alive_same "$pid" "$st"; then state=running; else state=gone; fi
      [ -n "$ast" ] || ap="$ap(old)"
      printf '%-7s %-8s agent=%-12s session=%-24s %-5s %s\n' "$pid" "$state" "$ap" "$ses" "$how" "$command"
    done < "$REC"
    ;;
  cleanup)
    [ -f "$REC" ] || { echo "nothing recorded"; exit 0; }
    lock || die "state file is locked by another cleanup; try again"
    trap unlock EXIT
    agent_st=""; [ -n "$agent" ] && agent_st="$(lstart "$agent")"
    # No selector: only what the calling agent recorded.
    mine=0; [ "$all" = 0 ] && [ "$dead" = 0 ] && [ "$given" = 0 ] && [ -z "$agent" ] && mine=1
    keep="$DIR/records.tsv.keep"; : > "$keep"
    killed=0
    while IFS="$TAB" read -r pid st ap ses how command ast; do
      [ -n "$pid" ] || continue
      if ! alive_same "$pid" "$st"; then continue; fi        # already gone or PID reused: drop record
      select=0
      [ "$all" = 1 ] && select=1
      [ "$given" = 1 ] && [ "$ses" = "$session" ] && select=1
      if [ -n "$agent" ] && [ -n "$ast" ] && [ "$ap" = "$agent" ] && [ "$ast" = "$agent_st" ]; then select=1; fi
      if [ "$mine" = 1 ] && [ -n "$ast" ] && [ "$ap" = "$me" ] && [ "$ast" = "$me_st" ]; then select=1; fi
      if [ "$dead" = 1 ] && [ -n "$ast" ] && [ "$ap" != 0 ] && ! alive_same "$ap" "$ast"; then select=1; fi
      if [ "$select" = 1 ]; then
        now="$(cmdline "$pid")"
        if [ "$(exe_of "$now")" != "$(exe_of "$command")" ]; then
          echo "skipped $pid: command changed ($now)"; select=0
        elif is_ancestor_of_me "$pid"; then
          echo "skipped $pid: it runs this cleanup"; select=0
        fi
      fi
      if [ "$select" = 0 ] || [ "$dry" = 1 ]; then
        row "$pid" "$st" "$ap" "$ses" "$how" "$command" "$ast" >> "$keep"
        [ "$select" = 1 ] || continue
      fi
      kids="$(descendants "$pid")"
      if [ "$dry" = 1 ]; then
        echo "would stop $pid ($command)${kids:+ and children $(printf '%s' "$kids" | tr '\n' ' ')}"
        continue
      fi
      # shellcheck disable=SC2086
      kill -TERM $kids "$pid" 2>/dev/null
      for _ in 1 2 3 4 5 6 7 8 9 10; do kill -0 "$pid" 2>/dev/null || break; sleep 0.2; done
      # shellcheck disable=SC2086
      if kill -0 "$pid" 2>/dev/null; then kill -KILL $kids "$pid" 2>/dev/null; fi
      echo "stopped $pid ($command)"
      killed=$((killed + 1))
    done < "$REC"
    mv "$keep" "$REC"
    [ "$dry" = 1 ] || echo "stopped $killed process(es)"
    ;;
  free-port)
    lo="${1:-5400}"; hi="${2:-5999}"
    for _ in $(seq 1 50); do
      p=$((lo + RANDOM % (hi - lo + 1)))
      # Connecting succeeds only if something listens there.
      if ! (exec 3<>"/dev/tcp/127.0.0.1/$p") 2>/dev/null; then echo "$p"; exit 0; fi
    done
    die "no free port found in $lo-$hi"
    ;;
  hook)
    phase="${1:-}"
    input="$(cat | tr -d '\n')"
    # session_id (Claude Code, Codex, Gemini CLI), sessionId (Copilot), conversation_id (Cursor)
    sid=""
    for f in session_id sessionId conversation_id; do
      [ -n "$sid" ] || sid="$(printf '%s' "$input" | sed -n "s/.*\"$f\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p")"
    done
    sid="${sid:-$session}"
    case "$phase" in
      pre) "$0" snapshot --session "$sid" ;;
      post) "$0" collect --session "$sid" ;;
      end) "$0" cleanup --session "$sid" --agent-pid "$me" >/dev/null ;;
      start) "$0" cleanup --dead-agents >/dev/null ;;
      *) die "hook phase must be start, pre, post or end" ;;
    esac
    exit 0
    ;;
  *)
    sed -n '2,30p' "$0" | sed 's/^# \{0,1\}//'
    { [ -z "$cmd" ] || [ "$cmd" = help ]; } && exit 0 || exit 2
    ;;
esac
