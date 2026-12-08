// Smoke test for the frontend build. Uses Node's built-in test runner,
// so it needs no extra packages: run with `node --test tests/smoke.test.mjs`
// from the frontend folder after `npm run build`.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const buildDir = process.env.BUILD_PATH || 'dist';

test('build folder exists', () => {
  assert.ok(existsSync(buildDir), `${buildDir} was not created by npm run build`);
});

test('index.html is present and has a mount point', () => {
  const html = readFileSync(join(buildDir, 'index.html'), 'utf8');
  assert.match(html, /<div id="(root|app)"/, 'no #root or #app element in index.html');
});

test('JavaScript bundle was produced', () => {
  const files = readdirSync(buildDir, { recursive: true }).map(String);
  assert.ok(files.some((f) => f.endsWith('.js')), 'no .js files in the build output');
});