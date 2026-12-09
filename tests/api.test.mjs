import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';

const PORT = process.env.API_TEST_PORT || '5055';
const BASE = `http://localhost:${PORT}`;
const HEALTH = process.env.HEALTH_PATH || '/api/health';
const isWin = process.platform === 'win32';
let server;
let exited = null; // set if the server process stops on its own

before(async () => {
  server = spawn('npm', ['start'], {
    env: { ...process.env, PORT },
    stdio: 'inherit',
    shell: isWin,
    detached: !isWin, // own process group, so stop() also ends the node child
  });
  server.on('exit', (code) => { exited = code ?? 'signal'; });

  for (let i = 0; i < 40; i++) {
    if (exited !== null) {
      throw new Error(`Server exited (code ${exited}) before answering ${HEALTH}; see its error output above`);
    }
    try {
      const res = await fetch(BASE + HEALTH);
      if (res.ok) return;
    } catch { /* not listening yet */ }
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error(`Server did not answer ${HEALTH} on port ${PORT} within 20 seconds`);
});

after(() => {
  if (!server || exited !== null) return; // nothing left to stop
  try {
    if (isWin) spawnSync('taskkill', ['/pid', String(server.pid), '/T', '/F']);
    else process.kill(-server.pid, 'SIGTERM');
  } catch { /* already gone */ }
});

test('health endpoint returns 200 and status ok', async () => {
  const res = await fetch(BASE + HEALTH);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(String(body.status).toLowerCase(), 'ok');
});

test('health endpoint returns JSON', async () => {
  const res = await fetch(BASE + HEALTH);
  assert.match(res.headers.get('content-type') || '', /application\/json/);
});

test('unknown route returns 404', async () => {
  const res = await fetch(`${BASE}/api/this-route-does-not-exist`);
  assert.equal(res.status, 404);
});
