#!/usr/bin/env bash
# Start a command in the background and record its PID so cleanup.sh can stop it later.
# Usage: track.sh [--session S] -- <command...>   (the -- is optional when no options are given)
exec "$(dirname "$0")/proctrack.sh" run "$@"
