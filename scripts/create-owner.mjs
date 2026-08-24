import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const __dirname = dirname(fileURLToPath(import.meta.url));
const envPath = join(__dirname, '..', '.env');

function loadEnv(path) {
  if (!existsSync(path)) {
    console.error(`No .env found at ${path}. Copy .env.example to .env and fill it in first.`);
    process.exit(1);
  }
  const text = readFileSync(path, 'utf-8');
  for (const rawLine of text.split('\n')) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let value = line.slice(eq + 1).trim();
    if (value.startsWith('"') && value.endsWith('"')) value = value.slice(1, -1);
    if (!(key in process.env)) process.env[key] = value;
  }
}

loadEnv(envPath);

const [, , email, password, name] = process.argv;
if (!email || !password || !name) {
  console.error('Usage: node scripts/create-owner.mjs <email> <password> "<name>"');
  process.exit(1);
}

const required = ['FIREBASE_PROJECT_ID', 'FIREBASE_CLIENT_EMAIL', 'FIREBASE_PRIVATE_KEY', 'FIREBASE_DATABASE_URL'];
const missing = required.filter((k) => !process.env[k]);
if (missing.length) {
  console.error(`Missing in .env: ${missing.join(', ')}`);
  process.exit(1);
}

const app = initializeApp({
  credential: cert({
    projectId: process.env.FIREBASE_PROJECT_ID,
    clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
    privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
  }),
  databaseURL: process.env.FIREBASE_DATABASE_URL,
});

const auth = getAuth(app);
const db = getFirestore(app);

try {
  const userRecord = await auth.createUser({ email, password, displayName: name });
  await auth.setCustomUserClaims(userRecord.uid, { role: 'owner' });
  await db.collection('users').doc(userRecord.uid).set({
    name,
    email,
    role: 'owner',
    createdAt: Date.now(),
  });
  console.log(`Owner account created.\nUID: ${userRecord.uid}\nLogin with: ${email} / (the password you passed in)`);
} catch (err) {
  console.error('Failed to create owner:', err.message);
  process.exit(1);
}
