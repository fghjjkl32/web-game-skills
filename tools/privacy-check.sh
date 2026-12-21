#!/usr/bin/env bash
# Fail when files in the repository leak private data.
#
#   bash tools/privacy-check.sh                    # generic checks only (what CI runs)
#   PRIVACY_TERMS_FILE=/path/outside/repo/terms.txt bash tools/privacy-check.sh
#   bash tools/privacy-check.sh --terms <file> [--tracked-only]
#
# Generic checks: absolute home paths, email addresses, common access-token prefixes.
# Private IPs are allowed. Searches tracked files plus untracked files that are not
# ignored (so leaks are caught before they are committed); --tracked-only skips the latter.
#
# Personal terms (company, product or people names, private hosts) must never be written
# into this repository, not even into a checker. Keep them in a file OUTSIDE the repo,
# one extended regex per line (case-insensitive, '#' starts a comment), and point
# PRIVACY_TERMS_FILE (or --terms) at it.
set -u

cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)" || exit 2

terms="${PRIVACY_TERMS_FILE:-}"
untracked=1
while [ $# -gt 0 ]; do
  case "$1" in
    --terms) terms="${2:-}"; shift 2 ;;
    --tracked-only) untracked=0; shift ;;
    -h|--help) sed -n '2,15p' "$0"; exit 0 ;;
    *) echo "unknown option: $1" >&2; exit 2 ;;
  esac
done

fail=0

report() { # $1 = label, $2 = matches (empty = pass)
  if [ -n "$2" ]; then
    echo "FAIL  $1:"
    printf '%s\n' "$2" | cut -c1-200 | sed 's/^/      /'
    fail=1
  else
    echo "ok    $1"
  fi
}

# git grep over the repo. This script is excluded: it has to spell out the patterns.
grep_repo() {
  local scope=()
  [ "$untracked" -eq 1 ] && scope=(--untracked)
  git grep -nIE ${scope[@]+"${scope[@]}"} "$@" -- . ':!tools/privacy-check.sh' 2>/dev/null
}

# 1. Absolute home directories. Placeholder names (you, user, name, runner, ...) are fine.
placeholders='(you|your-?name|user|username|name|me|example|runner|USER|<[^>]*>|\$USER|\$\{USER\})'
hits="$(grep_repo -e '/Users/[^/[:space:]"`)]+/' -e '/home/[^/[:space:]"`)]+/' -e '[A-Za-z]:\\+Users\\+[^\\[:space:]]+' \
  | grep -vE "(/Users/|/home/|Users\\\\+)${placeholders}([/\\\\]|$)")"
report "absolute home paths" "$hits"

# 2. Email addresses. Allowed: GitHub/Anthropic noreply forms, example.* domains, git@host remotes.
hits="$(grep_repo -o -e '[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)*\.[A-Za-z]{2,}' \
  | grep -vE ':[^:]*@users\.noreply\.github\.com$|:noreply@(anthropic|github)\.com$|@example\.(com|org|net)$|:git@[A-Za-z0-9.-]+$')"
report "email addresses" "$hits"

# 3. Access tokens by well-known prefix, and private key blocks.
hits="$(grep_repo -e 'gh[pousr]_[A-Za-z0-9]{20,}' -e 'github_pat_[A-Za-z0-9_]{20,}' -e 'sk-(ant-|proj-)?[A-Za-z0-9_-]{20,}' \
  -e 'xox[abpr]-[A-Za-z0-9-]{10,}' -e 'AKIA[0-9A-Z]{16}' -e '-----BEGIN [A-Z ]*PRIVATE KEY-----')"
report "access tokens / private keys" "$hits"

# 4. Personal terms from a file outside the repository.
if [ -n "$terms" ]; then
  if [ ! -f "$terms" ]; then echo "FAIL  terms file not found: $terms"; exit 2; fi
  if git ls-files --error-unmatch "$terms" >/dev/null 2>&1; then
    echo "FAIL  the terms file is tracked by git: remove it from the repository"; fail=1
  fi
  args=(); pats=()
  while IFS= read -r t || [ -n "$t" ]; do
    t="${t%$'\r'}"
    case "$t" in ''|'#'*) continue ;; esac
    args+=(-e "$t"); pats+=("$t")
  done < "$terms"
  if [ ${#pats[@]} -gt 0 ]; then
    report "personal terms (${#pats[@]} patterns from terms file)" "$(grep_repo -i "${args[@]}")"
    joined="$(IFS='|'; printf '%s' "${pats[*]}")"
    names="$( { git ls-files; [ "$untracked" -eq 1 ] && git ls-files --others --exclude-standard; } | grep -iE "$joined")"
    report "personal terms in file names" "$names"
  fi
else
  echo "skip  personal terms (set PRIVACY_TERMS_FILE to a file outside the repo)"
fi

if [ "$fail" -eq 0 ]; then echo "ok    privacy-check"; else echo "FAIL  privacy-check"; fi
exit "$fail"
