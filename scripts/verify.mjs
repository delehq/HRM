import { spawn } from 'node:child_process';
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = await mkdtemp(path.join(tmpdir(), 'peopleflow-qa-'));
const url = 'http://localhost:5081';
const environment = { ...process.env, HRM_DATA_DIR: data, HRM_TEST_URL: url, ASPNETCORE_ENVIRONMENT: 'Development' };
let server;
let log = '';
async function start() {
  server = spawn('dotnet', [path.join(root, 'backend/bin/Release/net10.0/PeopleFlow.Api.dll'), '--urls', url], { cwd: path.join(root, 'backend'), env: environment, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] });
  server.stdout.on('data', x => { log += x; });
  server.stderr.on('data', x => { log += x; });
  server.on('error', error => { log += error.message; });
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw new Error(`API exited: ${log}`);
    try { if ((await fetch(`${url}/api/health`)).ok) return; } catch {}
    await new Promise(resolve => setTimeout(resolve, 200));
  }
  throw new Error(`API did not start: ${log}`);
}
async function stop() {
  if (!server || server.exitCode !== null) return;
  const done = new Promise(resolve => server.once('exit', resolve));
  server.kill();
  await done;
}
async function run(script) {
  await new Promise((resolve, reject) => {
    const process = spawn('node', [path.join(root, 'scripts', script)], { cwd: root, env: environment, stdio: 'inherit', windowsHide: true });
    process.once('error', reject);
    process.once('exit', code => code === 0 ? resolve() : reject(new Error(`${script} failed with exit code ${code}`)));
  });
}
try {
  await start();
  await run('api-smoke.mjs');
  // An actual process restart verifies durability, rather than only an in-memory refresh.
  await stop();
  await start();
  const login = await fetch(`${url}/api/auth/login`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'admin@peopleflow.local', password: 'Demo@12345' }) }).then(x => x.json());
  const state = await fetch(`${url}/api/bootstrap`, { headers: { Authorization: `Bearer ${login.token}` } }).then(x => x.json());
  if (!state.employees?.some(x => x.firstName === 'Test' && x.lastName === 'Colleague' && x.salary === 475000)) throw new Error('Restart persistence failed');
  console.log('Database restart persistence passed.');
  if (!process.argv.includes('--api-only')) await run('e2e.mjs');
  console.log('All verification passed against an isolated temporary database.');
} finally {
  await stop();
  await mkdir(path.join(root, 'artifacts'), { recursive: true });
  await writeFile(path.join(root, 'artifacts', 'verification-server.log'), log);
  await rm(data, { recursive: true, force: true });
}
