import React, { useEffect, useState } from 'react';
import { SparkIcon, XIcon, ChevronRightIcon, CheckCircleIcon } from './icons/Icons';

const WHATSAPP_NUMBER = '919142450715'; // +91 91424 50715
const WEBSITE_URL = 'https://sparkedgecrm.netlify.app/';
const WHATSAPP_MESSAGE = "Hi SparkEdge! I saw your work on a school ERP/website and I'd like to know more about getting one for my business.";

const PITCH_POINTS = [
  'Custom websites & web apps for your business',
  'School / business ERP systems, built to your workflow',
  'Fast delivery, clean design, ongoing support',
];

/**
 * Renders "SparkEdge" as a clickable inline trigger. Clicking it opens a
 * small marketing popup card (pitch, WhatsApp button, website link) so
 * anyone reading "powered by SparkEdge" can reach out for similar work.
 * Self-contained styling (see styles/sparkedge-badge.css) so it looks
 * right whether it's dropped into the dark ERP theme or the light public
 * site theme.
 */
export default function SparkEdgeBadge({ label = 'SparkEdge', as: Tag = 'b' }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <>
      <Tag
        role="button"
        tabIndex={0}
        className="sparkedge-trigger"
        onClick={(e) => { e.stopPropagation(); setOpen(true); }}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setOpen(true); } }}
      >
        {label}
      </Tag>

      {open && (
        <div className="sparkedge-modal-overlay" onClick={() => setOpen(false)}>
          <div className="sparkedge-modal-card" onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true" aria-label="About SparkEdge">
            <button type="button" className="sparkedge-modal-close" onClick={() => setOpen(false)} aria-label="Close">
              <XIcon size={16} />
            </button>

            <span className="sparkedge-modal-glow" aria-hidden="true" />
            <span className="sparkedge-modal-ribbon"><SparkIcon size={11} /> Crafted by SparkEdge</span>

            <div className="sparkedge-modal-brand">
              <span className="sparkedge-modal-logo">
                <img src="/sparkedge-logo.svg" alt="SparkEdge logo" width="42" height="42" />
              </span>
              <div>
                <strong>SparkEdge</strong>
                <span>Websites & ERP systems for your business</span>
              </div>
            </div>

            <p className="sparkedge-modal-tagline">
              This site was designed & built by SparkEdge. Want something like this — a
              website, or a full ERP — for your own school or business?
            </p>

            <ul className="sparkedge-modal-points">
              {PITCH_POINTS.map((p) => (
                <li key={p}><CheckCircleIcon size={15} /> {p}</li>
              ))}
            </ul>

            <div className="sparkedge-modal-actions">
              <a
                className="sparkedge-modal-btn sparkedge-modal-btn-whatsapp"
                href={`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(WHATSAPP_MESSAGE)}`}
                target="_blank"
                rel="noopener noreferrer"
              >
                <svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                  <path d="M17.5 14.4c-.3-.1-1.6-.8-1.9-.9-.2-.1-.4-.1-.6.1-.2.3-.7.9-.8 1-.2.2-.3.2-.5.1-.3-.1-1.2-.4-2.2-1.4-.8-.7-1.4-1.6-1.5-1.9-.2-.3 0-.5.1-.6.1-.1.3-.3.4-.5.1-.1.2-.3.3-.4.1-.2 0-.4 0-.5-.1-.1-.6-1.4-.8-1.9-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.3.3-1 1-1 2.3 0 1.4 1 2.7 1.1 2.9.1.2 2 3.1 4.9 4.3.7.3 1.2.5 1.6.6.7.2 1.3.2 1.8.1.5-.1 1.6-.7 1.9-1.3.2-.6.2-1.1.2-1.3 0-.1-.2-.2-.4-.3z" />
                  <path d="M12 2C6.5 2 2 6.5 2 12c0 1.9.5 3.6 1.4 5.1L2 22l5.1-1.3c1.4.8 3.1 1.2 4.9 1.2 5.5 0 10-4.5 10-10S17.5 2 12 2zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3.1.8.8-3-.2-.3C4 14.9 3.6 13.5 3.6 12c0-4.6 3.8-8.4 8.4-8.4s8.4 3.8 8.4 8.4-3.8 8.2-8.4 8.2z" />
                </svg>
                WhatsApp Us
              </a>
              <a className="sparkedge-modal-btn sparkedge-modal-btn-site" href={WEBSITE_URL} target="_blank" rel="noopener noreferrer">
                Visit Website <ChevronRightIcon size={14} />
              </a>
            </div>

            <p className="sparkedge-modal-copyright">
              © {new Date().getFullYear()} SparkEdge. All rights reserved.
            </p>
          </div>
        </div>
      )}
    </>
  );
}
