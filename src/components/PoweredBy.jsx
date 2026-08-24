import React from 'react';
import { SparkIcon } from './icons/Icons';
import SparkEdgeBadge from './SparkEdgeBadge';

/** Small "ERP powered by SparkEdge" branding tag, used across the app. */
export default function PoweredBy({ className = '' }) {
  return (
    <span className={`powered-tag ${className}`}>
      <SparkIcon size={13} /> ERP powered by <SparkEdgeBadge />
    </span>
  );
}
