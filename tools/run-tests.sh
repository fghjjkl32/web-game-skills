#!/usr/bin/env bash
# Run every unit test and smoke check in the repository. Tests are discovered by glob, so a new
# skill's tests/ folder is picked up without editing this file. No network, no Chrome.
#
#   bash tools/run-tests.sh
#
# Discovered:
#   node --test     skills/*/tests/*.test.{js,mjs}
#   bash            skills/*/tests/*.sh
#   syntax checks   python3 -m py_compile on **/*.py, bash -n on **/*.sh,
#                   node --check on **/*.mjs and skills/*/scripts/*.js
#   JSON            every *.json parses
#   smoke           balance example, cdp-play --help, eval self-test (golden/bad overlays)
set -u
cd "$(git -C "$(dirname "$0")" rev-parse --show-toplevel)" || exit 2

pass=0; fail=0; failed=()
run() { # $1 = label, rest = command
  local label="$1"; shift
  local out
  if out="$("$@" 2>&1)"; then
    pass=$((pass + 1)); echo "ok    $label"
  else
    fail=$((fail + 1)); failed+=("$label"); echo "FAIL  $label"
    printf '%s\n' "$out" | tail -n 25 | sed 's/^/      /'
  fi
}

# Files outside vendored/output folders, NUL-safe.
list() { find skills tools evals examples hooks .github -type f "$@" \
  -not -path '*/node_modules/*' -not -path '*/.git/*' -not -path '*/__pycache__/*' -not -path '*/playtest-out/*' 2>/dev/null | sort; }

# 1. Unit tests
node_tests=()
while IFS= read -r f; do node_tests+=("$f"); done < <(find skills -path '*/tests/*' -type f \( -name '*.test.js' -o -name '*.test.mjs' \) | sort)
if [ ${#node_tests[@]} -gt 0 ]; then
  # One file per run so a failure names its file. (node --test <dir> is not portable across Node versions.)
  for f in "${node_tests[@]}"; do run "node --test $f" node --test "$f"; done
fi
while IFS= read -r f; do run "bash $f" bash "$f"; done < <(find skills -path '*/tests/*' -type f -name '*.sh' | sort)

# 2. Syntax checks
# Byte code goes to a temp dir so no __pycache__ appears in the tree.
pycache="$(mktemp -d)"; trap 'rm -rf "$pycache"' EXIT
while IFS= read -r f; do run "py_compile $f" env PYTHONPYCACHEPREFIX="$pycache" python3 -m py_compile "$f"; done < <(list -name '*.py')
while IFS= read -r f; do run "bash -n $f" bash -n "$f"; done < <(list -name '*.sh')
while IFS= read -r f; do run "node --check $f" node --check "$f"; done < <(list -name '*.mjs'; find skills -path '*/scripts/*' -name '*.js' -type f | sort)
while IFS= read -r f; do run "json $f" node -e 'JSON.parse(require("fs").readFileSync(process.argv[1], "utf8"))' "$f"; done < <(list -name '*.json'; find .claude-plugin -name '*.json' -type f 2>/dev/null)

# 3. Smoke checks
if [ -f skills/game-balance-sim/examples/rocket-climb/sim.mjs ]; then
  run "balance example sim" node skills/game-balance-sim/examples/rocket-climb/sim.mjs
fi
if [ -f skills/web-game-playtest/scripts/cdp-play.mjs ]; then
  run "cdp-play --help" node skills/web-game-playtest/scripts/cdp-play.mjs --help
fi
if [ -f evals/selftest.mjs ]; then
  run "evals self-test" node evals/selftest.mjs
fi

echo
if [ "$fail" -eq 0 ]; then echo "ok    run-tests: $pass passed"; else
  echo "FAIL  run-tests: $fail failed, $pass passed"; printf '      - %s\n' "${failed[@]}"; fi
[ "$fail" -eq 0 ]
