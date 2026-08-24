import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// `npm run dev` (scripts/dev.mjs) starts the local functions server on
// port 9999 and passes FUNCTIONS_PORT=9999 to Vite automatically — this is
// the default local dev path and does NOT use `netlify dev` (see
// scripts/dev.mjs for why: netlify-cli has a widely-reported bug where its
// Edge Functions/Deno setup can hang and silently block the real Functions
// server, causing every /.netlify/functions/* call to 404 forever even
// though the CLI prints "ready").
//
// If you run `npm run dev:netlify` (netlify dev) or plain `vite` instead,
// this falls back to port 8888, which is where `netlify dev` normally
// serves functions.
const functionsPort = process.env.FUNCTIONS_PORT || 8888;

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/.netlify/functions': {
        target: `http://localhost:${functionsPort}`,
        changeOrigin: true,
      },
    },
  },
});
