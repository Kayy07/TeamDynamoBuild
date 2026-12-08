set -euo pipefail

PORT="${PORT:-4173}"
DEPLOY_DIR="${DEPLOY_DIR:-$HOME/dynamo-deploy}"

if [[ $# -ge 1 ]]; then
  TAG="build-$1"
else
  TAG="$(gh release list --limit 1 --json tagName --jq '.[0].tagName')"
fi
echo "Deploying $TAG to http://localhost:$PORT"

rm -rf "$DEPLOY_DIR" && mkdir -p "$DEPLOY_DIR"
gh release download "$TAG" --pattern 'Frontend-build-*.zip' --dir "$DEPLOY_DIR"
unzip -q "$DEPLOY_DIR"/Frontend-build-*.zip -d "$DEPLOY_DIR/site"

# -s makes unknown paths fall back to index.html, so React Router routes work.
npx --yes serve -s "$DEPLOY_DIR/site" -l "$PORT"
