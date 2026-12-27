#!/usr/bin/env bash
# Runs the E2E tests in parallel on stacks of their own, next to an app that may be running on :4200/:8080.
#
# The E2E tests reset the database before every test, so tests that share a database cannot run at the same time,
# and run against the app you are trying out by hand they would wipe your data. This script builds the app once
# (the Angular build inside the backend, as in the container) and starts one backend with its own database per
# worker. Playwright spreads the tests over the workers (e2e/tests/helpers.ts sends each to its stack).
#
#   scripts/e2e.sh                                # fast run: every test on mobile, the @desktop tests on desktop
#   scripts/e2e.sh --full                         # every test on mobile and on desktop
#   scripts/e2e.sh tests/f04-responses.spec.ts    # other arguments go to «playwright test»
#   scripts/e2e.sh --frontend achievements        # one frontend of its own: its specs (e2e/tests/achievements) and
#                                                 # the ones of others that meet it inside the app (modules.json)
#   scripts/e2e.sh --frontend drivers,swissunihockey
#   scripts/e2e.sh --workers 2 --project=mobile
#   scripts/e2e.sh --no-build tests/seed.spec.ts  # reuse the last build, whatever changed since
#   scripts/e2e.sh --rebuild                      # build again although no input changed
#
# Build: skipped for the frontend and the backend whose inputs are those of the last build (a hash next to the
# build output, E-258).
#
#   stack i   backend http://localhost:<first port + i> (profile dev, test data set, simulators), database
#             stv_e2e_<port - 8180>: stv_e2e_0 … for the first run, stv_e2e_10 … for one beside it
#
# Workers: --workers or E2E_WORKERS; default: CPU cores minus one, at least 1, at most 4, and never more than the
# run has tests. First port: the first free range from 8180 on (steps of 10), so the app on :8080/:4200 keeps
# running; a fixed one with E2E_BASE_PORT. Logs: .local/e2e-backend-<port>.log. Everything is stopped when the
# tests are done.
#
# Several runs at the same time (E-261), e.g. one per frontend or one per worktree: each takes a port range and
# with it databases of its own. Runs of the same checkout share one build: the second waits for the first to
# build and then finds nothing to do. Do not change the sources while a run of the same checkout is going.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOGS="$ROOT/.local"
BASE_PORT="${E2E_BASE_PORT:-8180}"
PGPORT="${PGPORT:-5432}"
FULL=false
BUILD=true
REBUILD=false
WORKERS="${E2E_WORKERS:-}"
FRONTENDS=""
ARGS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --full) FULL=true ;;
    --no-build) BUILD=false ;;
    --rebuild) REBUILD=true ;;
    --workers) WORKERS="$2"; shift ;;
    --workers=*) WORKERS="${1#--workers=}" ;;
    --frontend) FRONTENDS="$2"; shift ;;
    --frontend=*) FRONTENDS="${1#--frontend=}" ;;
    *) ARGS+=("$1") ;;
  esac
  shift
done
if [ -z "$WORKERS" ]; then
  CORES="$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 2)"
  WORKERS=$((CORES - 1))
  [ "$WORKERS" -lt 1 ] && WORKERS=1
  [ "$WORKERS" -gt 4 ] && WORKERS=4
fi
mkdir -p "$LOGS"
if [ -n "$FRONTENDS" ]; then
  SPECS="$(node "$ROOT/scripts/affected.mjs" --frontend "$FRONTENDS")"
  # shellcheck disable=SC2206 # one argument per spec, no spaces in their names
  ARGS+=($SPECS)
fi

# ---------------------------------------------------------------- types of the tests, how many there are
[ -d "$ROOT/e2e/node_modules" ] || (cd "$ROOT/e2e" && npm ci --no-audit --no-fund)
# Playwright only strips the types, so a type error in a test would go unnoticed. Checked first: it takes seconds.
(cd "$ROOT/e2e" && npx tsc --noEmit -p .)
# A stack is a JVM and a database: a run of few tests starts only as many as it can use. If the list cannot be
# made (e.g. an option that does not go with --list), all stacks are started as before.
TESTS="$(cd "$ROOT/e2e" && E2E_FULL="$FULL" npx playwright test --list ${ARGS[@]+"${ARGS[@]}"} 2>/dev/null \
  | sed -n 's/^Total: \([0-9][0-9]*\) tests\{0,1\} in .*/\1/p')" || TESTS=""
if [ -n "$TESTS" ] && [ "$TESTS" -gt 0 ] && [ "$TESTS" -lt "$WORKERS" ]; then
  WORKERS="$TESTS"
fi

if [ "${CI:-}" != "true" ]; then
  "$ROOT/scripts/db-start.sh"
fi

# ---------------------------------------------------------------- databases
sql() { # runs one statement as the user stv on the maintenance database, prints the result
  if command -v psql >/dev/null 2>&1; then
    PGPASSWORD="${STV_DB_PASSWORD:-stv}" psql -h localhost -p "$PGPORT" -U "${STV_DB_USER:-stv}" -d postgres -tAc "$1"
  else
    # PostgreSQL in a container (e.g. «stv-db»): use the psql inside it
    docker exec "${E2E_DB_CONTAINER:-stv-db}" psql -U "${STV_DB_USER:-stv}" -d postgres -tAc "$1"
  fi
}
database_of() { # port: the database of the stack on that port, so two runs never share one
  if [ "$1" -ge 8180 ]; then echo "stv_e2e_$(($1 - 8180))"; else echo "stv_e2e_p$1"; fi
}

# ---------------------------------------------------------------- stop what this script started
PIDS=()
LOCKS=()
# A lock is a folder with the process id of its owner: «mkdir» either makes it or fails, also for two runs that
# start in the same moment. The lock of a run that is gone (killed, crashed) is taken over.
lock() { # folder: 0 if this run holds it now
  if mkdir "$1" 2>/dev/null; then
    echo $$ >"$1/pid"
    LOCKS+=("$1")
    return 0
  fi
  # Taking over is guarded by a folder of its own, and the owner is read again inside the guard: of two runs that
  # find the same stale lock in the same moment only one gets it
  if ! mkdir "$1.takeover" 2>/dev/null; then
    # A guard is held for a moment; one that is older than a minute was left by a run that was killed
    find "$1.takeover" -maxdepth 0 -mmin +1 -exec rmdir {} \; 2>/dev/null || true
    mkdir "$1.takeover" 2>/dev/null || return 1
  fi
  local owner taken=1
  owner="$(cat "$1/pid" 2>/dev/null || true)"
  if [ -n "$owner" ] && ! kill -0 "$owner" 2>/dev/null && rm -rf "$1" && mkdir "$1" 2>/dev/null; then
    echo $$ >"$1/pid"
    LOCKS+=("$1")
    taken=0
  fi
  rmdir "$1.takeover" 2>/dev/null || true
  return "$taken"
}
unlock() { # folder
  if [ "$(cat "$1/pid" 2>/dev/null || true)" = "$$" ]; then rm -rf "$1"; fi
}
stop_port() { # on Windows a killed shell leaves its java child behind: stop whoever listens
  if command -v taskkill >/dev/null 2>&1; then
    for pid in $(netstat -ano 2>/dev/null | grep -E ":$1 " | grep LISTEN | awk '{print $NF}' | sort -u); do
      taskkill //PID "$pid" //T //F >/dev/null 2>&1 || true
    done
  fi
}
cleanup() {
  for pid in "${PIDS[@]}"; do
    kill "$pid" 2>/dev/null || true
  done
  if [ "${#PIDS[@]}" -gt 0 ]; then
    for i in $(seq 0 $((WORKERS - 1))); do
      stop_port $((BASE_PORT + i))
    done
  fi
  wait 2>/dev/null || true
  for folder in ${LOCKS[@]+"${LOCKS[@]}"}; do
    unlock "$folder"
  done
}
trap cleanup EXIT INT TERM

port_taken() { # something answers or listens there
  curl -s -o /dev/null --max-time 2 "http://localhost:$1" && return 0
  netstat -an 2>/dev/null | grep -E "[:.]$1 " | grep -q LISTEN
}
# The ports are claimed for the whole machine, not for this checkout: a run in another worktree uses the same
# ports and databases. Claimed before looking, so a run that is still building already holds its range.
PORT_LOCKS="${TMPDIR:-/tmp}"
range_free() { # first port: nobody claimed a port of the workers and all of them are free
  local i j
  for i in $(seq 0 $((WORKERS - 1))); do
    # Every port has its lock, so a range that starts elsewhere (E2E_BASE_PORT) or is longer than ten ports
    # cannot overlap with another run either
    if ! lock "$PORT_LOCKS/stv-e2e-port-$(($1 + i)).lock" || port_taken $(($1 + i)); then
      for j in $(seq 0 "$i"); do
        unlock "$PORT_LOCKS/stv-e2e-port-$(($1 + j)).lock"
      done
      return 1
    fi
  done
}
if [ -n "${E2E_BASE_PORT:-}" ]; then
  if ! range_free "$BASE_PORT"; then
    echo "A port from $BASE_PORT is already in use. Choose another first port with E2E_BASE_PORT." >&2
    PIDS=()
    trap - EXIT INT TERM
    exit 1
  fi
else
  # Without a choice: the first free range from 8180 on, in steps of 10, so that a second run, the app on
  # :8080/:4200 or anything else listening is left alone
  until range_free "$BASE_PORT"; do
    BASE_PORT=$((BASE_PORT + 10))
    if [ "$BASE_PORT" -gt 8980 ]; then
      echo "No free ports between 8180 and 8990. Choose a first port with E2E_BASE_PORT." >&2
      PIDS=()
      trap - EXIT INT TERM
      exit 1
    fi
  done
fi

# The scratch databases are shared by every checkout on the machine. One that was last used with other migrations
# (another branch in another worktree) is made anew: Flyway would refuse to start on it. The note on the database
# says which migrations it was made for.
MIGRATIONS="$(cd "$ROOT/backend/src/main/resources/db/migration" && for f in $(ls | LC_ALL=C sort); do echo "$f"; tr -d '\r' <"$f"; done | git hash-object --stdin)"
for i in $(seq 0 $((WORKERS - 1))); do
  database="$(database_of $((BASE_PORT + i)))"
  made_for="$(sql "select coalesce(shobj_description(oid, 'pg_database'), '-') from pg_database where datname = '$database'")"
  if [ "$made_for" != "migrations $MIGRATIONS" ]; then
    if [ -n "$made_for" ]; then
      echo "Database $database was used with other migrations: making it anew …"
      sql "drop database if exists $database with (force)" >/dev/null
    else
      echo "Creating database $database …"
    fi
    sql "create database $database owner ${STV_DB_USER:-stv}" >/dev/null
    sql "comment on database $database is 'migrations $MIGRATIONS'" >/dev/null
  fi
  # Scratch data that every test resets: no commit has to wait for the disk. For these databases only.
  sql "alter database $database set synchronous_commit = off" >/dev/null \
    || echo "Could not switch off synchronous_commit for $database (not its owner?); the run is only slower." >&2
done

# ---------------------------------------------------------------- build: frontend into the backend
# Build configuration «preview» (test mode with /dev-login) and backend profile dev (test endpoints). Both go
# into folders of their own (frontend/dist-e2e, backend/target-e2e), so a running «ng serve», «quarkus:dev» or
# test run of the same sources is left alone.
# Each build leaves the hash of its inputs next to its output; the same hash again means the same build. When in
# doubt a path belongs to the inputs: a build too many costs a minute, a build too few tests old code.
inputs_hash() { # extra-text paths... : every file under the paths that is not ignored, with its content
  local extra="$1" files
  shift
  files="$(cd "$ROOT" && git -c core.quotePath=false ls-files -co --exclude-standard -- "$@" | LC_ALL=C sort -u \
    | while IFS= read -r f; do if [ -f "$f" ]; then printf '%s\n' "$f"; fi; done)"
  [ -n "$files" ] || { echo "No input files found for: $*" >&2; exit 1; }
  { printf '%s\n%s\n' "$extra" "$files"; printf '%s\n' "$files" | (cd "$ROOT" && git hash-object --stdin-paths); } \
    | git hash-object --stdin
}
unchanged() { # stamp-file hash output
  [ "$REBUILD" = false ] && [ -e "$3" ] && [ "$(cat "$1" 2>/dev/null)" = "$2" ]
}
JAR="$ROOT/backend/target-e2e/quarkus-app/quarkus-run.jar"
if [ "$BUILD" = true ]; then
  # One build at a time in this checkout: a second run waits and then finds the build of the first
  waited=0
  until lock "$LOGS/e2e-build.lock"; do
    [ "$waited" -gt 0 ] || echo "Another run of this checkout is building: waiting for it …"
    waited=$((waited + 1))
    if [ "$waited" -gt 900 ]; then
      echo "The other build did not finish within 15 minutes. If none is running, delete $LOGS/e2e-build.lock." >&2
      exit 1
    fi
    sleep 1
  done
  [ -d "$ROOT/frontend/node_modules" ] || (cd "$ROOT/frontend" && npm ci --no-audit --no-fund)
  # .package-lock.json is what is really installed, which can differ from the lock file
  FRONTEND_HASH="$(inputs_hash "node $(node --version) $(cat "$ROOT/frontend/node_modules/.package-lock.json" 2>/dev/null | git hash-object --stdin)" \
    frontend docs/api/openapi.yaml scripts/e2e.sh)" # this script: it holds the build commands
  FRONTEND_STAMP="$ROOT/frontend/dist-e2e/.inputs-hash"
  if unchanged "$FRONTEND_STAMP" "$FRONTEND_HASH" "$ROOT/frontend/dist-e2e/browser/index.html"; then
    echo "Frontend unchanged since the last build: not built again."
  else
    echo "Building the frontend for the E2E tests …"
    rm -f "$FRONTEND_STAMP"
    (cd "$ROOT/frontend" && npx ng build --configuration preview --output-path dist-e2e >"$LOGS/e2e-frontend-build.log" 2>&1) \
      || { cat "$LOGS/e2e-frontend-build.log" >&2; exit 1; }
    echo "$FRONTEND_HASH" >"$FRONTEND_STAMP"
  fi
  # The jar holds the frontend build (backend/pom.xml, profile e2e), so the frontend is an input of the backend
  BACKEND_HASH="$(inputs_hash "frontend $FRONTEND_HASH $(java -version 2>&1 | head -1) $(env | grep '^QUARKUS_' | LC_ALL=C sort || true)" \
    backend/pom.xml backend/src/main)"
  BACKEND_STAMP="$ROOT/backend/target-e2e/.inputs-hash"
  if unchanged "$BACKEND_STAMP" "$BACKEND_HASH" "$JAR"; then
    echo "Backend unchanged since the last build: not built again."
  else
    echo "Building the backend for the E2E tests …"
    rm -f "$BACKEND_STAMP"
    # clean: a deleted class, migration or old frontend chunk must not stay in the jar
    (cd "$ROOT/backend" && mvn -B -q clean package -Pe2e -Dmaven.test.skip=true -Dquarkus.profile=dev)
    echo "$BACKEND_HASH" >"$BACKEND_STAMP"
  fi
  unlock "$LOGS/e2e-build.lock"
fi
[ -f "$JAR" ] || { echo "No build found ($JAR). Run without --no-build once." >&2; exit 1; }

# ---------------------------------------------------------------- one backend per worker
wait_for() { # url name seconds [pid log-file]
  local i=0
  # With a log file: its own log must say that it listens. An answer alone could come from another process that
  # had the port first (a run of a checkout whose script claims no ports), while this backend died of it.
  until { [ -z "${5:-}" ] || grep -q 'Listening on: ' "$5" 2>/dev/null; } && curl -fsS -o /dev/null "$1" 2>/dev/null; do
    i=$((i + 1))
    if [ "$i" -ge "$3" ]; then
      echo "$2 is not reachable after $3 seconds. Logs: $LOGS" >&2
      exit 1
    fi
    # Its process is gone (e.g. Flyway refused the database): say so now, with what it wrote last
    if [ -n "${4:-}" ] && ! kill -0 "$4" 2>/dev/null; then
      echo "$2 stopped while starting. The end of ${5:-its log}:" >&2
      tail -n 30 "${5:-/dev/null}" >&2 || true
      exit 1
    fi
    sleep 1
  done
}
STACKS=""
echo "Starting $WORKERS backend(s) from :$BASE_PORT (databases $(database_of "$BASE_PORT") … $(database_of $((BASE_PORT + WORKERS - 1))), test data set) …"
for i in $(seq 0 $((WORKERS - 1))); do
  port=$((BASE_PORT + i))
  (cd "$ROOT/backend" && STV_SIMULATION=true STV_ROUTE_WARM_UP=false STV_DB_URL="jdbc:postgresql://localhost:$PGPORT/$(database_of "$port")" \
    STV_APP_URL="http://localhost:$port" \
    exec java -Dquarkus.http.port="$port" -jar "$JAR") >"$LOGS/e2e-backend-$port.log" 2>&1 &
  PIDS+=($!)
  STACKS="${STACKS:+$STACKS,}http://localhost:$port"
done
for i in $(seq 0 $((WORKERS - 1))); do
  wait_for "http://localhost:$((BASE_PORT + i))/api/test/clock" "Backend $i" 180 "${PIDS[$i]}" "$LOGS/e2e-backend-$((BASE_PORT + i)).log"
done

# A backend that just started is slow on its first requests (classes, connections, first queries): without this
# the first test of every worker pays for that. Nothing here may fail the run; every test resets the database.
warm_up() { # base-url
  local url="$1" jar="$LOGS/e2e-warm-up-${1##*:}.cookies" get="curl -s -o /dev/null --max-time 60" asset path
  local event=40000000-0000-4000-8000-000000000001 match_day=40000000-0000-4000-8000-000000000004
  for asset in $(curl -s --max-time 60 "$url/" | grep -oE '(src|href)="[^"]+\.(js|css)"' | cut -d'"' -f2); do
    $get "$url/${asset#/}"
  done
  $get -X POST "$url/api/test/reset"
  $get -c "$jar" -H 'Content-Type: application/json' -d '{"loginKey":"petra"}' "$url/api/test/login"
  for path in me events "events/$event" "events/$event/overview" "events/$match_day" "events/$match_day/call-up" \
    teams notifications seasons persons statistics achievements/me; do
    $get -b "$jar" "$url/api/$path"
  done
  rm -f "$jar"
}
WARM_UPS=()
for i in $(seq 0 $((WORKERS - 1))); do
  warm_up "http://localhost:$((BASE_PORT + i))" || true &
  WARM_UPS+=($!)
done
wait "${WARM_UPS[@]}"

# ---------------------------------------------------------------- tests
cd "$ROOT/e2e"
# A folder of its own for what a failed test leaves behind: Playwright empties it at the start of a run
E2E_STACKS="$STACKS" E2E_FULL="$FULL" npx playwright test --trace off --output "test-results/run-$BASE_PORT" ${ARGS[@]+"${ARGS[@]}"}
