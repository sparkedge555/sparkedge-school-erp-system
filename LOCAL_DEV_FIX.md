# Fix for "Function ... was not found (HTTP 404)" in local dev

## What was happening

`netlify dev` showed a "ready" banner, but **every** call to any Netlify
Function (`admit-student`, `create-user`, etc.) returned 404.

This is a real, widely-reported bug in `netlify-cli` itself, not a bug in
this project's code:
- `netlify dev` always tries to set up an **Edge Functions** runtime
  (downloads and runs a Deno binary) even though this project has zero
  edge functions.
- When that Deno setup silently hangs or fails — common on Windows, with
  antivirus software, or on restricted/corporate networks — it blocks the
  regular Functions server from ever finishing initialization.
- The CLI still prints "Server now ready", so there's no obvious error —
  every request to `/.netlify/functions/*` just 404s forever.
- Confirmed upstream reports: netlify/cli#7621, #7044, #7329, #955, #1076.

## The fix (now automatic)

`npm run dev` no longer uses `netlify dev` for local development at all.
It now runs `scripts/dev.mjs`, which:

1. Auto-installs `netlify/functions`'s own dependencies (`firebase-admin`)
   the first time, if missing.
2. Starts `scripts/local-functions-server.mjs` — a small, dependency-free
   script that loads every function in `netlify/functions/` and serves them
   on `http://localhost:9999/.netlify/functions/<name>`, using real
   Firebase Admin behavior (auth checks, Firestore writes, etc.) — the same
   code that runs once deployed.
3. Starts Vite, which is configured (`vite.config.js`) to proxy
   `/.netlify/functions/*` requests to that local server.
4. Keeps both processes running together and shuts both down on Ctrl+C.

**You just run one command:**

```
npm run dev
```

Then open **http://localhost:5173**. Nothing else to start, no second
terminal, no `netlify dev`. Make sure a `.env` file exists in the project
root first (copy `.env.example` and fill in your Firebase Admin
credentials) — the functions server loads it automatically.

## If you specifically need `netlify dev`

For example, to test redirects/headers exactly as Netlify's own edge would
apply them before a deploy, you can still run it directly:

```
npm run dev:netlify
```

This is unchanged and untouched by the fix above — if `netlify-cli` is
working fine on your machine, this still works exactly as before. It's
just no longer required for day-to-day development.

## Real deployment

Untouched. `npm run build`, `netlify.toml`, and Netlify's own build/deploy
servers work exactly as before — this Deno bug doesn't occur there, since
Netlify's build servers only need the Edge Functions setup to succeed once,
on their own infrastructure.
