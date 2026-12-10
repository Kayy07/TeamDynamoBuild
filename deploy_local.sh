set -euo pipefail

PORT="${PORT:-4173}"
API_PORT="${API_PORT:-5000}"
DEPLOY_DIR="${DEPLOY_DIR:-$HOME/dynamo-deploy}"
BACKEND_ENV_FILE="${BACKEND_ENV_FILE:-dynamo-research-backend/.env}"
START_DB="${START_DB:-auto}"
SCHEMA_FILE="${SCHEMA_FILE:-dynamo-research-database/database/init.cql}"
DB_CONTAINER=dynamo-scylladb  
COMPOSE_FILE="${COMPOSE_FILE:-dynamo-research-backend/docker-compose.yml}"

port_open() { (exec 3<>"/dev/tcp/127.0.0.1/$1") 2>/dev/null; }

# download release
if [[ $# -ge 1 ]]; then
  TAG="build-$1"
else
  TAG="$(gh release list --limit 1 --json tagName --jq '.[0].tagName')"
fi
echo "Deploying $TAG"

rm -rf "$DEPLOY_DIR" && mkdir -p "$DEPLOY_DIR"
gh release download "$TAG" --pattern 'Frontend-build-*.zip' --pattern 'Backend-build-*.zip' --dir "$DEPLOY_DIR"
unzip -q "$DEPLOY_DIR"/Frontend-build-*.zip -d "$DEPLOY_DIR/site"
unzip -q "$DEPLOY_DIR"/Backend-build-*.zip  -d "$DEPLOY_DIR/backend"

if [[ -f "$BACKEND_ENV_FILE" ]]; then
  cp "$BACKEND_ENV_FILE" "$DEPLOY_DIR/backend/.env"
  echo "Copied $BACKEND_ENV_FILE into the deployed backend"
  grep -v '^FRONTEND_ORIGIN=' "$DEPLOY_DIR/backend/.env" > "$DEPLOY_DIR/backend/.env.tmp" || true
  echo "FRONTEND_ORIGIN=http://localhost:$PORT" >> "$DEPLOY_DIR/backend/.env.tmp"
  mv "$DEPLOY_DIR/backend/.env.tmp" "$DEPLOY_DIR/backend/.env"
  echo "Set FRONTEND_ORIGIN=http://localhost:$PORT for the deployed backend"
else
  echo "WARNING: $BACKEND_ENV_FILE not found. Set BACKEND_ENV_FILE=path/to/.env if it lives elsewhere."
fi

# db
if [[ "$START_DB" != "0" ]]; then
  if port_open 9042; then
    echo "Database already listening on 127.0.0.1:9042"
  else
    command -v docker >/dev/null || { echo "Docker is needed to start the local database (or run with START_DB=0)"; exit 1; }
    [[ -f "$COMPOSE_FILE" ]] || { echo "$COMPOSE_FILE not found (set COMPOSE_FILE=path)"; exit 1; }
    echo "Starting ScyllaDB from $COMPOSE_FILE"
    docker compose -f "$COMPOSE_FILE" up -d scylladb

    echo -n "Waiting for the database to accept queries (can take a minute)"
    for _ in $(seq 1 60); do
      if docker exec "$DB_CONTAINER" cqlsh -e 'describe keyspaces' >/dev/null 2>&1; then
        echo " ready"; break
      fi
      echo -n "."; sleep 3
    done
    docker exec "$DB_CONTAINER" cqlsh -e 'describe keyspaces' >/dev/null 2>&1 \
      || { echo; echo "Database did not start. Check: docker logs $DB_CONTAINER"; exit 1; }
  fi

  KEYSPACE="${KEYSPACE:-$(grep -iE '^[A-Z_]*KEYSPACE=' "$DEPLOY_DIR/backend/.env" 2>/dev/null | head -n1 | cut -d= -f2- | tr -d "\"' \r" || true)}"
  if [[ -n "$KEYSPACE" ]] && docker ps --format '{{.Names}}' | grep -qx "$DB_CONTAINER"; then
    docker exec "$DB_CONTAINER" cqlsh -e \
      "CREATE KEYSPACE IF NOT EXISTS $KEYSPACE WITH replication = {'class': 'NetworkTopologyStrategy', 'datacenter1': 1} AND tablets = {'enabled': false};"
    echo "Keyspace $KEYSPACE is ready"
    if [[ -f "$SCHEMA_FILE" ]]; then
      docker exec -i "$DB_CONTAINER" cqlsh -k "$KEYSPACE" < "$SCHEMA_FILE"
      echo "Loaded schema from $SCHEMA_FILE"
    else
      echo "WARNING: $SCHEMA_FILE not found, tables were not created"
    fi
  fi
fi

# backend
( cd "$DEPLOY_DIR/backend" && npm ci --omit=dev --silent )
( cd "$DEPLOY_DIR/backend" && PORT="$API_PORT" exec npm start ) &
BACKEND_PID=$!
trap 'echo; echo "Stopping backend"; kill $BACKEND_PID 2>/dev/null || true' EXIT

echo "Waiting for backend on http://localhost:$API_PORT/api/health ..."
up=0
for _ in $(seq 1 40); do
  if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
    echo "Backend stopped during startup; see its error above."; exit 1
  fi
  if curl -sf "http://localhost:$API_PORT/api/health" >/dev/null; then up=1; break; fi
  sleep 0.5
done
[[ $up -eq 1 ]] || { echo "Backend did not answer within 20 seconds."; exit 1; }
echo "Backend is up"

# frontend
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
echo "Backend: http://localhost:$API_PORT"
PORT="$PORT" API_TARGET="http://localhost:$API_PORT" node "$SCRIPT_DIR/serve_local.mjs" "$DEPLOY_DIR/site"