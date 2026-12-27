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
#   scripts/e2e.sh --workers 2 --project=mobile
#   scripts/e2e.sh --no-build tests/seed.spec.ts  # reuse the last build, whatever changed since
#   scripts/e2e.sh --rebuild                      # build again although no input changed
#
# Build: skipped for the frontend and the backend whose inputs are those of the last build (a hash next to the
# build output, E-258).
#
#   stack i   backend http://localhost:<8180+i> (profile dev, test data set, simulators), database stv_e2e_<i>
#
# Workers: --workers or E2E_WORKERS; default: CPU cores minus one, at least 1, at most 4, and never more than the
# run has tests. First port: the first
# free range from 8180 on (steps of 10), so the app on :8080/:4200 keeps running; a fixed one with
# E2E_BASE_PORT. Logs: .local/e2e-backend-<i>.log. Everything is stopped when the tests are done.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
LOGS="$ROOT/.local"
BASE_PORT="${E2E_BASE_PORT:-8180}"
PGPORT="${PGPORT:-5432}"
FULL=false
BUILD=true
REBUILD=false
WORKERS="${E2E_WORKERS:-}"
ARGS=()
while [ $# -gt 0 ]; do
  case "$1" in
    --full) FULL=true ;;
    --no-build) BUILD=false ;;
    --rebuild) REBUILD=true ;;
    --workers) WORKERS="$2"; shift ;;
    --workers=*) WORKERS="${1#--workers=}" ;;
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
for i in $(seq 0 $((WORKERS - 1))); do
  if [ "$(sql "select 1 from pg_database where datname = 'stv_e2e_$i'")" != "1" ]; then
    echo "Creating database stv_e2e_$i …"
    sql "create database stv_e2e_$i owner ${STV_DB_USER:-stv}" >/dev/null
  fi
  # Scratch data that every test resets: no commit has to wait for the disk. For these databases only.
  sql "alter database stv_e2e_$i set synchronous_commit = off" >/dev/null \
    || echo "Could not switch off synchronous_commit for stv_e2e_$i (not its owner?); the run is only slower." >&2
done

# ---------------------------------------------------------------- stop what this script started
PIDS=()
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
  for i in $(seq 0 $((WORKERS - 1))); do
    stop_port $((BASE_PORT + i))
  done
  wait 2>/dev/null || true
}
trap cleanup EXIT INT TERM

port_taken() { # something answers or listens there
  curl -s -o /dev/null --max-time 2 "http://localhost:$1" && return 0
  netstat -an 2>/dev/null | grep -E "[:.]$1 " | grep -q LISTEN
}
range_free() { # first port: all ports of the workers are free
  for i in $(seq 0 $((WORKERS - 1))); do
    if port_taken $(($1 + i)); then return 1; fi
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

# ---------------------------------------------------------------- build: frontend into the backend
# Build configuration «preview» (test mode with /dev-login) and backend profile dev (test endpoints). Both go
# into folders of their own (frontend/dist-e2e, backend/target-e2e), so a running «ng serve», «quarkus:dev» or
# test run of the same sources is left alone.
# Each build leaves the hash of its inputs next to its output; the same hash again means the same build. When in
# doubt a path belongs to the inputs: a build too many costs a minute, a build too few tests old code.
inputs_hash() { # extra-text paths... : every file under the paths that is not ignored, with its content
  local extra="$1" files
  shift
  files="$(cd "$ROOT" && git -c core.quotePath=false ls-files -co --exclude-standard -- "$@" | sort -u \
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
  [ -d "$ROOT/frontend/node_modules" ] || (cd "$ROOT/frontend" && npm ci --no-audit --no-fund)
  # .package-lock.json is what is really installed, which can differ from the lock file
  FRONTEND_HASH="$(inputs_hash "node $(node --version) $(cat "$ROOT/frontend/node_modules/.package-lock.json" 2>/dev/null | git hash-object --stdin)" \
    frontend docs/api/openapi.yaml)"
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
  BACKEND_HASH="$(inputs_hash "frontend $FRONTEND_HASH $(java -version 2>&1 | head -1) $(env | grep '^QUARKUS_' | sort || true)" \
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
fi
[ -f "$JAR" ] || { echo "No build found ($JAR). Run without --no-build once." >&2; exit 1; }

# ---------------------------------------------------------------- one backend per worker
wait_for() { # url name seconds
  local i=0
  until curl -fsS -o /dev/null "$1" 2>/dev/null; do
    i=$((i + 1))
    if [ "$i" -ge "$3" ]; then
      echo "$2 is not reachable after $3 seconds. Logs: $LOGS" >&2
      exit 1
    fi
    sleep 1
  done
}
STACKS=""
echo "Starting $WORKERS backend(s) from :$BASE_PORT (databases stv_e2e_0 … stv_e2e_$((WORKERS - 1)), test data set) …"
for i in $(seq 0 $((WORKERS - 1))); do
  port=$((BASE_PORT + i))
  (cd "$ROOT/backend" && STV_SIMULATION=true STV_ROUTE_WARM_UP=false STV_DB_URL="jdbc:postgresql://localhost:$PGPORT/stv_e2e_$i" \
    STV_APP_URL="http://localhost:$port" \
    exec java -Dquarkus.http.port="$port" -jar "$JAR") >"$LOGS/e2e-backend-$i.log" 2>&1 &
  PIDS+=($!)
  STACKS="${STACKS:+$STACKS,}http://localhost:$port"
done
for i in $(seq 0 $((WORKERS - 1))); do
  wait_for "http://localhost:$((BASE_PORT + i))/api/test/clock" "Backend $i" 180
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
E2E_STACKS="$STACKS" E2E_FULL="$FULL" npx playwright test --trace off ${ARGS[@]+"${ARGS[@]}"}
