import React, { useState } from 'react';
import { DownloadIcon } from './icons/Icons';

/**
 * Two small buttons — "Colour" and "B&W" — that both call onDownload(colorMode)
 * with 'color' or 'bw'. Used anywhere a generated PDF (marksheet, certificate)
 * can be downloaded in either version.
 */
export default function DownloadButtons({ onDownload, label = 'Download', size = 'sm' }) {
  const [busy, setBusy] = useState(null);

  const trigger = async (mode) => {
    setBusy(mode);
    try {
      await onDownload(mode);
    } finally {
      setBusy(null);
    }
  };

  return (
    <div style={{ display: 'inline-flex', gap: 6 }}>
      <button className={`btn secondary ${size}`} onClick={() => trigger('color')} disabled={!!busy} title={`${label} — colour PDF`}>
        <DownloadIcon size={13} /> {busy === 'color' ? 'Preparing...' : `${label} (Colour)`}
      </button>
      <button className={`btn secondary ${size}`} onClick={() => trigger('bw')} disabled={!!busy} title={`${label} — black & white PDF`}>
        <DownloadIcon size={13} /> {busy === 'bw' ? 'Preparing...' : `${label} (B&W)`}
      </button>
    </div>
  );
}
