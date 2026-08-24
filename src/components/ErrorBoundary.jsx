import React from 'react';
import { AlertIcon } from './icons/Icons';

/**
 * Wraps the whole app (see main.jsx). Without this, an uncaught error
 * thrown anywhere during render — a bad API response shape, a null
 * dereference, anything — unmounts the entire React tree and leaves a
 * completely blank white page with no indication of what happened. This
 * catches that and shows a real, actionable message plus a way to recover
 * instead, so "blank screen" is never the failure mode of last resort.
 */
export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // eslint-disable-next-line no-console
    console.error('Unhandled error in app render:', error, info?.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{
          minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24,
        }}
        >
          <div className="card" style={{ maxWidth: 480 }}>
            <h3><AlertIcon size={18} /> Something went wrong</h3>
            <p className="muted">
              This page hit an unexpected error and couldn't finish loading. Reloading usually
              fixes it — if it keeps happening, it's worth reporting.
            </p>
            <p className="faint" style={{ fontSize: 12, wordBreak: 'break-word' }}>
              {this.state.error?.message || String(this.state.error)}
            </p>
            <button className="btn" onClick={() => window.location.reload()}>Reload</button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
