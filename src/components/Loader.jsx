import React from 'react';
import { SparkIcon } from './icons/Icons';

export default function Loader({ fullScreen = false, label = 'Loading...' }) {
  if (fullScreen) {
    return (
      <div className="loader-screen">
        <div className="spinner" />
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13 }}>
          <SparkIcon size={14} /> {label}
        </span>
      </div>
    );
  }
  return (
    <div className="muted" style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 0' }}>
      <span className="spinner" style={{ width: 16, height: 16, borderWidth: 2 }} />
      {label}
    </div>
  );
}
