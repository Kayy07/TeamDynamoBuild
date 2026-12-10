# TeamDynamoBuild
The container for our report and soon-to-be-added app image, will hold the automated builds

## Automating the build
1. The LaTeX file: 
Runs via terminal and on pushes/PR's to main branch. Compiles the latex file, runs a test check and exports in zip

2. Scripts
__Deployment__
!/usr/bin/env bash Deploy a CI-built frontend to localhost.

Usage: ./deploy_local.sh # latest build from GitHub Releases ./deploy_local.sh 42 # a specific build number (build-42) PORT=8080 ./deploy_local.sh # pick a different port

Needs: gh (logged in with gh auth login), unzip, and Node (for npx).

__Local APIs__
Serve the built frontend AND forward API calls to the backend, like Vite's
dev-server proxy does. No packages needed (Node 18+).

Usage: node serve_local.mjs <site-folder>
  PORT        frontend port            (default 4173)
  API_TARGET  where the backend runs   (default http://localhost:5000)
  API_PREFIX  paths sent to backend    (default /api)


3. Tests
__Shell Script__
!/usr/bin/env bash
Auto-test for the LaTeX report.
Usage: bash tests/check_report.sh <report_dir> <main_name_without_.tex>
Fails the build if the PDF is missing/empty or the log shows undefined refs.

__Smoke Test__
Smoke test for the frontend build. Uses Node's built-in test runner,
so it needs no extra packages: run with `node --test tests/smoke.test.mjs`
from the frontend folder after `npm run build`.

__Backend Test__
Auto-test for the Express backend. Uses Node's built-in test runner and
fetch, so it needs no extra packages (Node 18+).

Run from the backend folder:  node --test ../tests/api.test.mjs

It starts the server with `npm start` on a test port, waits for the health
endpoint, runs the checks, then stops the server.
    API_TEST_PORT  port to start the server on (default 5055)
    HEALTH_PATH    health route (default /api/health)