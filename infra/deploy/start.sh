#!/bin/sh
# Starts one part of the server's container (B0.4, D10):
#   start.sh server    the server; first applies migrations when ARCAZAR_OWNER_DATABASE_URL is set
#   start.sh worker    the job worker
# The owner's database address is used only by the migration step and is then removed from the
# environment, so the server itself never holds it (infra/README.md, "Deploy").
set -eu
case "${1:-server}" in
  server)
    if [ -n "${ARCAZAR_OWNER_DATABASE_URL:-}" ]; then
      python -m api.migrate
      unset ARCAZAR_OWNER_DATABASE_URL
    fi
    exec python -m api
    ;;
  worker)
    unset ARCAZAR_OWNER_DATABASE_URL
    exec python -m api.jobs.worker
    ;;
  *)
    echo "start.sh: unknown part $1 (server or worker)" >&2
    exit 2
    ;;
esac
