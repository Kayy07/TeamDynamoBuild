set -euo pipefail

PORT="${PORT:-4173}"
API_PORT="${API_PORT:-5000}"
DEPLOY_DIR="${DEPLOY_DIR:-$HOME/dynamo-deploy}"
BACKEND_ENV_FILE="${BACKEND_ENV_FILE:-backend/.env}"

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

# backend
if [[ -f "$BACKEND_ENV_FILE" ]]; then
  cp "$BACKEND_ENV_FILE" "$DEPLOY_DIR/backend/.env"
  echo "Copied $BACKEND_ENV_FILE into the deployed backend"
else
  echo "Note: no $BACKEND_ENV_FILE found, backend starts without a .env"
fi

( cd "$DEPLOY_DIR/backend" && npm ci --omit=dev --silent )
( cd "$DEPLOY_DIR/backend" && PORT="$API_PORT" npm start ) &
BACKEND_PID=$!
trap 'echo; echo "Stopping backend"; kill $BACKEND_PID 2>/dev/null || true' EXIT

echo "Waiting for backend on http://localhost:$API_PORT/api/health ..."
for _ in $(seq 1 40); do
  if curl -sf "http://localhost:$API_PORT/api/health" >/dev/null; then
    echo "Backend is up"; break
  fi
  sleep 0.5
done

# frontend
echo "Frontend: http://localhost:$PORT   Backend: http://localhost:$API_PORT"
npx --yes serve -s "$DEPLOY_DIR/site" -l "$PORT"