import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { Toaster } from 'react-hot-toast';
import App from './App.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import SetupRequired from './components/SetupRequired.jsx';
import { isFirebaseConfigured, missingFirebaseKeys } from './firebase.js';
import './styles/App.css';
import './styles/mobile.css';
import './styles/public-site.css';
import './styles/sparkedge-badge.css';

// If Firebase env vars are missing/invalid, skip mounting the real app
// entirely (AuthProvider and most pages assume a working `auth`/`db`) and
// show a clear setup screen instead. See src/firebase.js for why this
// check exists — without it, this case used to be a silent blank page.
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      {isFirebaseConfigured ? (
        <BrowserRouter>
          <AuthProvider>
            <Toaster position="top-right" />
            <App />
          </AuthProvider>
        </BrowserRouter>
      ) : (
        <SetupRequired missingKeys={missingFirebaseKeys} />
      )}
    </ErrorBoundary>
  </React.StrictMode>
);
