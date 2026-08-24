import React from 'react';
import { Link } from 'react-router-dom';

export default function Unauthorized() {
  return (
    <div className="auth-page">
      <div className="auth-box" style={{ textAlign: 'center' }}>
        <h2>403 — Not Authorized</h2>
        <p className="muted">You don't have permission to view this page.</p>
        <Link className="btn" to="/">Go home</Link>
      </div>
    </div>
  );
}
