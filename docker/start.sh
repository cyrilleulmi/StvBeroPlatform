#!/bin/sh
# Start of the container, for the hosted test environments (E-91, E-268) and for production (E-269, E-270).
# What each environment does with its data: docs/deployment.md.
#
# Profile preview without STV_DB_URL: a throwaway PostgreSQL starts inside the container, a new, empty cluster on
# every start, reachable only on 127.0.0.1. The data is lost when the machine stops, which is fine for seed data. The
# defaults of application.properties (localhost:5432, database and user «stv») point to it.
# With STV_DB_URL the app uses that database, no PostgreSQL starts here, and the data stays unless
# STV_RESET_AT_START=true asks for the opposite.
# Profile prod without STV_DB_URL: refused, because the data would be gone at the next start.
set -eu

refuse() {
  echo "start: REFUSED: $*" >&2
  exit 1
}

# The profile is fixed when the image is built (Dockerfile). Changing a variable afterwards does not turn a test
# environment into production or the other way round.
BUILT="$(cat built-profile)"
for running in "${QUARKUS_PROFILE:-$BUILT}" "${PROFILE:-$BUILT}"; do
  if [ "$running" != "$BUILT" ]; then
    refuse "this image was built with PROFILE=$BUILT but is started with profile $running. Set PROFILE as a build variable and build the image again."
  fi
done
export QUARKUS_PROFILE="$BUILT"

if [ -n "${STV_DB_URL:-}" ]; then
  # An empty variable counts as none
  if [ -z "${STV_RESET_AT_START:-}" ]; then unset STV_RESET_AT_START; fi
elif [ "$BUILT" != "preview" ]; then
  refuse "STV_DB_URL is missing. Profile $BUILT needs a database of its own that keeps its data."
elif [ "${STV_RESET_AT_START:-true}" != "true" ]; then
  refuse "STV_RESET_AT_START=$STV_RESET_AT_START asks to keep the data, but STV_DB_URL is missing and the database inside the container is lost at every stop."
else
  export STV_RESET_AT_START=true
  PGBIN="$(ls -d /usr/lib/postgresql/*/bin | sort -V | tail -n 1)"
  PGDATA=/tmp/pgdata
  rm -rf "$PGDATA"
  "$PGBIN/initdb" -D "$PGDATA" -U stv --auth=trust -E UTF8 --locale=C.UTF-8 >/dev/null
  "$PGBIN/pg_ctl" -D "$PGDATA" -w -l /tmp/postgres.log \
    -o "-c listen_addresses=127.0.0.1 -c unix_socket_directories=$PGDATA -c max_connections=40 -c shared_buffers=32MB -c fsync=off -c synchronous_commit=off" \
    start >/dev/null
  "$PGBIN/createdb" -h 127.0.0.1 -U stv stv
  echo "start: PostgreSQL $("$PGBIN/postgres" --version | awk '{print $3}') ready inside the container"
fi

if [ "$BUILT" = "prod" ]; then
  if [ -z "${STV_APP_URL:-}" ]; then
    echo "start: WARNING: STV_APP_URL is missing, links in e-mails and calendars will not work" >&2
  fi
  if [ -z "${STV_SMTP_HOST:-}" ] || [ -z "${STV_MAIL_FROM:-}" ]; then
    echo "start: WARNING: STV_SMTP_HOST or STV_MAIL_FROM is missing, nobody can receive a sign-in code" >&2
  fi
fi

# shellcheck disable=SC2086 # JAVA_OPTS holds several options
exec java ${JAVA_OPTS:-} -jar quarkus-run.jar
