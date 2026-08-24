import React from 'react';
import { AlertIcon } from './icons/Icons';

/**
 * Shown instead of <App /> when required Firebase env vars are missing or
 * invalid (see src/firebase.js). This is what used to be a silent, totally
 * blank page — now it's a real, actionable screen so a fresh clone with no
 * .env file fails loudly and tells you exactly what to do.
 */
export default function SetupRequired({ missingKeys }) {
  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
    }}
    >
      <div className="card" style={{ maxWidth: 640 }}>
        <h3><AlertIcon size={18} /> Firebase setup required</h3>
        <p className="muted">
          This app can't start yet because the Firebase configuration is missing or
          incomplete. Nothing is broken in the code — it just needs your Firebase
          project's credentials.
        </p>

        <p style={{ marginTop: 16, marginBottom: 6 }}><strong>Missing:</strong></p>
        <ul className="muted" style={{ margin: '0 0 16px', paddingLeft: 20 }}>
          {missingKeys.map((key) => <li key={key} style={{ fontFamily: 'monospace', fontSize: 13 }}>{key}</li>)}
        </ul>

        <p style={{ marginTop: 16, marginBottom: 6 }}><strong>To fix it:</strong></p>
        <ol className="muted" style={{ margin: '0 0 16px', paddingLeft: 20, lineHeight: 1.8 }}>
          <li>
            In the project root, copy <code>.env.example</code> to a new file named{' '}
            <code>.env</code>.
          </li>
          <li>
            Go to the{' '}
            <a
              href="https://console.firebase.google.com"
              target="_blank"
              rel="noreferrer"
              style={{ color: 'var(--primary-soft)', textDecoration: 'underline' }}
            >
              Firebase Console
            </a>{' '}
            → your project → Project settings → General → Your apps, and copy the
            config values into the <code>VITE_FIREBASE_*</code> lines of <code>.env</code>.
          </li>
          <li>Stop the dev server and run <code>npm run dev</code> again (env changes need a restart).</li>
        </ol>

        <p className="faint" style={{ fontSize: 12 }}>
          Full details, including the backend/Netlify Functions credentials needed for
          admin actions, are in <code>README.md</code> and <code>.env.example</code>.
        </p>

        <button className="btn" onClick={() => window.location.reload()} style={{ marginTop: 8 }}>
          I've added .env — Reload
        </button>
      </div>
    </div>
  );
}
