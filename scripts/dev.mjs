// ------------------------------------------------------------------------
// ONE-COMMAND LOCAL DEV RUNNER
// ------------------------------------------------------------------------
// Why this file exists:
// `netlify dev` tries to set up an Edge Functions runtime (downloads/runs a
// Deno binary) even though this project has zero edge functions. When that
// setup hangs or fails silently — common on Windows, behind a corporate
// proxy/firewall, or with antivirus software — it blocks the real Functions
// server from ever finishing initialization. The CLI still prints
// "Server now ready", but every request to /.netlify/functions/* then 404s
// forever. This is a widely-reported upstream netlify-cli bug, not a bug in
// this project's code:
//   https://github.com/netlify/cli/issues/7621
//   https://github.com/netlify/cli/issues/7044
//   https://github.com/netlify/cli/issues/7329
//
// This script sidesteps `netlify dev` entirely for local development. It:
//   1. Makes sure netlify/functions' own dependencies (firebase-admin) are
//      installed — auto-runs `npm install` there the first time if missing,
//      so a fresh clone works with a single `npm run dev`.
//   2. Starts scripts/local-functions-server.mjs (a minimal, dependency-free
//      stand-in for Netlify's Functions server) on port 9999.
//   3. Starts Vite, configured (via vite.config.js) to proxy
//      /.netlify/functions/* requests to that local server.
//   4. Keeps both processes' output visible, and shuts both down together
//      on Ctrl+C.
//
// This has NO effect on real Netlify deploys — netlify.toml and Netlify's
// own build/deploy servers are untouched, and don't have this Deno bug
// (their Edge Functions setup only needs to succeed once, on Netlify's own
// infrastructure).
//
// If you specifically want to test against the real `netlify dev` (e.g. to
// verify edge/redirect behavior before deploying), you can still run
// `netlify dev` directly — it's just no longer required for day-to-day work.
// ------------------------------------------------------------------------

import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');
const functionsDir = path.join(root, 'netlify', 'functions');
const functionsNodeModules = path.join(functionsDir, 'node_modules');

// For direct executable paths (e.g. process.execPath) — never needs a shell,
// and on Windows, shell:true actively breaks paths containing spaces
// (e.g. "C:\Program Files\nodejs\node.exe") because cmd.exe splits on the
// unquoted space. spawn() can invoke these directly without a shell.
function runExe(cmd, args, opts = {}) {
  return spawn(cmd, args, { stdio: 'inherit', ...opts });
}

// For shell commands that rely on PATH lookup / shim resolution (npm, npx,
// which are .cmd files on Windows and require a shell to resolve).
function run(cmd, args, opts = {}) {
  return spawn(cmd, args, { stdio: 'inherit', shell: process.platform === 'win32', ...opts });
}

function ensureFunctionsDepsInstalled() {
  if (fs.existsSync(functionsNodeModules)) return Promise.resolve();
  console.log('[dev] netlify/functions/node_modules not found — running "npm install" there first...\n');
  return new Promise((resolve, reject) => {
    const child = run('npm', ['install', '--no-audit', '--no-fund'], { cwd: functionsDir });
    child.on('exit', (code) => {
      if (code === 0) resolve();
      else reject(new Error(`npm install in netlify/functions exited with code ${code}`));
    });
  });
}

async function main() {
  try {
    await ensureFunctionsDepsInstalled();
  } catch (err) {
    console.error('[dev] Failed to install netlify/functions dependencies:', err.message);
    console.error('[dev] Try running "npm install" manually inside netlify/functions, then rerun "npm run dev".');
    process.exit(1);
  }

  console.log('[dev] Starting local functions server (port 9999) and Vite together...\n');
  console.log('[dev] (This replaces "netlify dev" for local development — see scripts/dev.mjs for why.)\n');

  const children = [];

  const functionsServer = runExe(
    process.execPath,
    ['--env-file-if-exists=.env', 'scripts/local-functions-server.mjs'],
    { cwd: root },
  );
  children.push(functionsServer);

  const vite = run('npx', ['vite'], {
    cwd: root,
    env: { ...process.env, FUNCTIONS_PORT: '9999' },
  });
  children.push(vite);

  let shuttingDown = false;
  function shutdown() {
    if (shuttingDown) return;
    shuttingDown = true;
    for (const child of children) child.kill();
    process.exit(0);
  }

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);

  for (const child of children) {
    child.on('exit', (code) => {
      if (!shuttingDown && code !== 0 && code !== null) {
        console.error(`[dev] A process exited unexpectedly (code ${code}). Shutting down the other one too.`);
        shutdown();
      }
    });
  }
}

main();
