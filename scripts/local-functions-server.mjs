// ------------------------------------------------------------------------
// LOCAL FUNCTIONS SERVER (workaround for a netlify-cli bug)
// ------------------------------------------------------------------------
// `netlify dev` bundles Netlify Functions AND spins up an "Edge Functions"
// runtime (which downloads/runs a Deno binary) even for projects — like
// this one — that don't use edge functions at all. On some machines that
// Deno download/setup silently hangs or fails, which blocks the regular
// Functions server from ever finishing initialization. The dev server still
// prints "ready", but every request to /.netlify/functions/* 404s forever.
// This is a known, widely-reported netlify-cli bug, not a bug in this
// project's code (see https://github.com/netlify/cli/issues/7621 and
// https://github.com/netlify/cli/issues/7700).
//
// This script is a minimal, dependency-free replacement JUST for serving
// the functions locally, so you're not blocked by that bug. It:
//   1. Loads every *.js file directly inside netlify/functions/ (skipping
//      utils/) and treats its `exports.handler` exactly like Netlify would.
//   2. Starts an HTTP server on port 9999 that turns incoming requests into
//      the same `event` object shape Netlify passes to handlers, and
//      returns whatever the handler returns.
//   3. Vite (started with plain `npm run dev`) is configured to proxy
//      `/.netlify/functions/*` requests straight to this server — so your
//      React app doesn't need to change at all.
//
// USAGE (two terminals):
//   Terminal 1:  node scripts/local-functions-server.mjs
//   Terminal 2:  npm run dev        (plain vite, NOT netlify dev)
// Then open http://localhost:5173 as usual.
//
// This is a local-dev-only workaround. It has no effect on your real
// Netlify deploys, which don't have this bug (Deno only needs to download
// once, successfully, on Netlify's own build servers).
// ------------------------------------------------------------------------

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const functionsDir = path.join(__dirname, '..', 'netlify', 'functions');
const PORT = process.env.LOCAL_FUNCTIONS_PORT || 9999;

async function loadFunctions() {
  const handlers = new Map();
  const files = fs.readdirSync(functionsDir).filter((f) => f.endsWith('.js'));

  for (const file of files) {
    const name = file.replace(/\.js$/, '');
    const fullPath = path.join(functionsDir, file);
    try {
      // Using dynamic import with a file:// URL works for both CJS and ESM
      // function files under Node's ESM loader.
      const mod = await import(pathToFileURL(fullPath).href);
      const handler = mod.handler || (mod.default && mod.default.handler);
      if (typeof handler === 'function') {
        handlers.set(name, handler);
        console.log(`  ✔ loaded function: ${name}`);
      } else {
        console.warn(`  ✘ ${file} has no exports.handler — skipped`);
      }
    } catch (err) {
      console.error(`  ✘ FAILED to load ${file}:`);
      console.error(`    ${err.message}`);
    }
  }
  return handlers;
}

function readBody(req) {
  return new Promise((resolve) => {
    let data = '';
    req.on('data', (chunk) => { data += chunk; });
    req.on('end', () => resolve(data));
  });
}

async function main() {
  console.log('Loading Netlify Functions from', functionsDir, '\n');
  const handlers = await loadFunctions();
  console.log(`\n${handlers.size} function(s) loaded.\n`);

  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url, `http://localhost:${PORT}`);
    const match = url.pathname.match(/^\/\.netlify\/functions\/([^/]+)/);

    if (!match || !handlers.has(match[1])) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: `Function "${match ? match[1] : url.pathname}" was not found by the local functions server.` }));
      return;
    }

    const name = match[1];
    const handler = handlers.get(name);
    const rawBody = await readBody(req);

    // Mirrors the shape of the `event` object Netlify's Lambda-compatible
    // runtime passes to handlers.
    const event = {
      httpMethod: req.method,
      headers: req.headers, // Node lowercases header names already
      path: url.pathname,
      queryStringParameters: Object.fromEntries(url.searchParams),
      body: rawBody || null,
      isBase64Encoded: false,
    };

    try {
      const result = await handler(event, {});
      res.writeHead(result.statusCode || 200, {
        'Content-Type': 'application/json',
        ...(result.headers || {}),
      });
      res.end(result.body || '');
    } catch (err) {
      console.error(`Error in function "${name}":`, err);
      res.writeHead(500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ error: err.message || 'Unhandled error in local function server.' }));
    }
  });

  server.listen(PORT, () => {
    console.log(`Local Functions server ready: http://localhost:${PORT}/.netlify/functions/<name>`);
    console.log('Now run "npm run dev" (plain vite) in another terminal, and open http://localhost:5173\n');
  });
}

main();
