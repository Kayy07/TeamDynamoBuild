# TeamDynamoBuild
The container for our report and soon-to-be-added app image, will hold the automated builds

## Automating the build
1. The LaTeX file:
Runs via terminal and on pushes/PR's to main branch. Compiles the latex file, runs a test check and exports in zip

2. Shell Script:
!/usr/bin/env bash
Deploy a CI-built frontend to localhost.

Usage:
   ./deploy_local.sh            # latest build from GitHub Releases
   ./deploy_local.sh 42         # a specific build number (build-42)
   PORT=8080 ./deploy_local.sh  # pick a different port

Needs: gh (logged in with `gh auth login`), unzip, and Node (for npx).