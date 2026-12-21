#!/usr/bin/env bash
# Stop processes recorded by track.sh or the agent hooks. Never touches unrecorded processes.
# Usage: cleanup.sh [--dry-run] [--session S] [--agent-pid P] [--dead-agents] [--all]
exec "$(dirname "$0")/proctrack.sh" cleanup "$@"
