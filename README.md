# School ERP System

A complete School Management ERP built with **React (Vite)**, **Netlify Functions** (serverless backend),
and **Firebase** (Authentication, Firestore, Realtime Database) as the backend/data layer.

## Features

- **Role-based auth**: Owner, Admin, Teacher, Student — one login screen, different dashboards
- **Admissions**: online application intake + direct admit (creates login + profile in one step)
- **Student management**: profiles, class assignment, admission numbers
- **Teacher management**: create teacher logins, assign subjects
- **Fee management**: fee structures per class/term, manual + "online" payment recording, auto-computed invoices/balances
- **Transport management**: routes, vehicles, drivers, per-student transport fee assignment
- **Results/Exams**: exam creation, teachers enter marks, students view their results
- **Attendance**: teachers mark daily attendance per class
- **Announcements/Notices**: targeted to everyone / students / teachers
- **Certificates**: issue bonafide / transfer / character / achievement certificates with unique certificate numbers
- **Owner settings**: create admin accounts, change any user's role

## Tech stack

- Frontend: React 18 + Vite + React Router
- Backend: Netlify Functions (Node.js) using `firebase-admin` for privileged operations
- Database: Firestore (primary data), Realtime Database (presence, live bus tracking, live notices, chat)
- Auth: Firebase Authentication with **custom claims** for roles

## Project structure

```
school-erp-system/
├── netlify/functions/       # Serverless backend (Node + firebase-admin)
│   ├── utils/firebaseAdmin.js
│   ├── create-user.js       # admin creates any staff/admin login
│   ├── set-user-role.js     # owner changes a user's role
│   ├── admit-student.js     # full admission workflow
│   ├── record-payment.js    # trusted fee-payment write path
│   ├── generate-fee-invoice.js
│   ├── issue-certificate.js
│   └── get-dashboard-stats.js
├── src/
│   ├── firebase.js          # Firebase client SDK init
│   ├── context/AuthContext.jsx
│   ├── routes/ProtectedRoute.jsx
│   ├── layouts/             # Owner / Teacher / Student shell layouts
│   ├── components/          # Sidebar, Navbar, Loader
│   ├── services/            # Firestore CRUD wrappers + Netlify Functions API client
│   ├── pages/
│   │   ├── auth/             (Login, Unauthorized)
│   │   ├── owner/             (Dashboard, Admissions, Students, Teachers,
│   │   │                       FeeManagement, TransportManagement, Results,
│   │   │                       Announcements, Certificates, Settings)
│   │   ├── teacher/           (Dashboard, MyClasses, Attendance, EnterResults, Announcements)
│   │   └── student/           (Dashboard, MyProfile, FeeStatus, Results, Transport, Notices)
│   └── utils/                (roles/permissions, constants)
├── firestore.rules          # Firestore security rules (role-based)
├── firestore.indexes.json
├── database.rules.json      # Realtime Database security rules
├── firebase.json
├── netlify.toml
└── .env.example
```

## Setup

### 1. Create a Firebase project
1. Go to https://console.firebase.google.com and create a project.
2. Enable **Authentication → Email/Password**.
3. Enable **Firestore Database** (start in production mode — rules are provided).
4. Enable **Realtime Database** (start in locked mode — rules are provided).
5. Register a **Web App** to get your client config (for `.env`).
6. Go to **Project settings → Service accounts → Generate new private key** to get admin credentials (for Netlify env vars).

### 2. Install dependencies
```bash
npm install
cd netlify/functions && npm install && cd ../..
```

### 3. Configure environment variables
Copy `.env.example` to `.env` and fill in:
- `VITE_FIREBASE_*` — from your Web App config (safe to expose client-side)
- `FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_DATABASE_URL` — from your service account JSON (server-only, **never commit these**)

When deploying to Netlify, set the same variables in **Site settings → Environment variables** (the `VITE_*` ones and the server-only ones).

### 4. Deploy Firebase security rules
```bash
npm install -g firebase-tools
firebase login
firebase use --add        # select your project
firebase deploy --only firestore:rules,firestore:indexes,database
```

### 5. Create your first Owner account
Custom claims (roles) can only be set server-side. Bootstrap your first owner account by:
1. Manually creating a user in Firebase Console → Authentication.
2. In Firebase Console → Firestore, create a doc at `users/{that-uid}` with `{ name, email, role: "owner" }`.
3. Use the [Firebase Admin SDK Node REPL](https://firebase.google.com/docs/admin/setup) or a one-off script to run:
   ```js
   admin.auth().setCustomUserClaims(uid, { role: 'owner' });
   ```
   (Alternatively, temporarily relax `create-user.js`'s role check to bootstrap the very first owner, then restore it.)

Once you have one owner account, use **Settings → Create a staff account** in the app to create further admin accounts, and the **Teachers**/**Admissions** pages to create teacher and student logins — all fully through the UI from then on.

### 6. Run locally
```bash
netlify dev
```
This runs the Vite frontend **and** the Netlify Functions together at `http://localhost:8888` (recommended, since the app calls `/.netlify/functions/*`). Plain `npm run dev` also works for frontend-only work but the serverless functions won't be reachable.

### 7. Deploy
Push to a Git repo and connect it to Netlify (or run `netlify deploy --prod`). Netlify auto-detects `netlify.toml` and builds/deploys both the site and the functions.

## Troubleshooting

**"Request to admit-student failed" (or any other `Api.*` call failing with a generic message)**
This almost always means the browser couldn't get a real JSON response from `/.netlify/functions/*`. Common causes, in order of likelihood:
1. **You're running `npm run dev` / `vite` instead of `netlify dev`.** Plain Vite has no idea what a Netlify Function is — `/.netlify/functions/admit-student` simply 404s. Fix: stop the dev server and run `netlify dev` instead (see step 6 above).
2. **Missing/incorrect Firebase Admin env vars** (`FIREBASE_PROJECT_ID`, `FIREBASE_CLIENT_EMAIL`, `FIREBASE_PRIVATE_KEY`, `FIREBASE_DATABASE_URL`) — either in your local `.env` or in the Netlify dashboard's Environment Variables for a deployed site. The function throws before it can return JSON, so Netlify serves a generic error page instead.
3. **`FIREBASE_PRIVATE_KEY` newline formatting.** It must keep its `\n` escape sequences exactly as copied from the service account JSON — `firebaseAdmin.js` converts them back to real newlines automatically, but only if they were preserved when you pasted the value.
4. **Deployed but the function failed to bundle**, i.e. `firebase-admin` wasn't installed for the functions bundle. Locally this means you skipped `cd netlify/functions && npm install` from step 2. On Netlify's own build servers this is auto-installed from `netlify/functions/package.json`, but check the "Functions" tab in your Netlify dashboard for build/runtime logs if it still happens.

This project's error messages now surface the real HTTP status/cause (see `src/services/api.js`) instead of only "Request to X failed", so re-check the toast text after updating — it should now point you directly at the problem. As of this update, `admit-student` and `create-user` also **no longer crash silently** on a missing/misconfigured env var, or even on a missing `firebase-admin` module — every one of these failure modes now returns a clear JSON `{ error: "..." }` naming the exact problem (e.g. which `FIREBASE_*` variable is missing, or that the `firebase-admin` package failed to load) instead of a bare, undecodable HTTP 500. And if the account gets created in Firebase Auth but the Firestore write fails, the just-created login is automatically rolled back so retrying the same email doesn't get stuck on "already in use".

**Why you previously saw ONLY `Function "admit-student" failed (HTTP 500)` with no further detail:** if the function crashed before its own code ran (e.g. `require('firebase-admin')` itself throwing because the dependency wasn't installed), Netlify/AWS Lambda returns its own crash JSON shape (`{ errorMessage, errorType, trace }`) instead of this project's `{ error: "..." }` shape — and the old frontend code only ever checked for `data.error`, so it silently fell through to the generic message. Both sides are now fixed: `firebaseAdmin.js` catches the `require()` failure itself and returns a proper `{ error }` response, and `api.js` also reads Lambda's `errorMessage`/`errorType` as a fallback so nothing gets swallowed either way.

## What's new in this update

- **Owner has every function a teacher/admin has**: the owner's Results page now includes an "Enter marks" panel (previously entering marks was teacher-only), in addition to exam creation, cross-checking, and publish/unpublish it already had.
- **No more manual UID hunting**: both the Teachers and Students pages have a 🔒 "Manage login" action per row that lets the owner/admin change that person's login email and/or reset their password directly — it already knows their uid from the record you're viewing. The owner Settings page's "Change a user's role" tool is now a searchable dropdown of real people instead of a blank UID text box.
- **Richer teacher profiles**: qualification, phone, which classes they teach, and which subjects they teach (both multi-select) are now captured at admission time and editable afterward.
- **Owner-only salary**: monthly salary is stored in a separate `teacherSalaries/{uid}` Firestore collection whose security rules only allow the **owner** — not admin, not the teacher, not students — to read or write it, matching "only visible on the owner's portal." See `firestore.rules`.

## Security notes

- All privileged writes (creating logins, admitting students, issuing certificates, setting roles) go through **Netlify Functions**, which verify the caller's Firebase ID token and role server-side — never trust the client.
- Firestore/RTDB rules are a second layer of defense matching the same role model, and are the ultimate source of truth if a function is ever bypassed.
- Rotate your Firebase Admin service account key if it's ever exposed, and never commit `.env`.
- The demo "Pay Now" flow directly records a payment for illustration. Replace with a real payment gateway (Razorpay, Stripe, etc.) and verify payments via the gateway's server-side webhook before calling `record-payment`.

## Extending

- Add PDF certificate generation server-side (e.g. `pdf-lib`) inside `issue-certificate.js`.
- Add email/SMS notifications (e.g. via a Netlify Function calling SendGrid/Twilio) on admission, payment, and result publish.
- Add a parent-facing view by adding a `parent` role linked to one or more `studentId`s.
- Add file uploads (student photos, documents) using Firebase Storage — the SDK is already initialized in `src/firebase.js`.
