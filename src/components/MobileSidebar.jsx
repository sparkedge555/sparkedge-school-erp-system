import React, { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import Sidebar from './Sidebar';

/**
 * Mobile-only wrapper around <Sidebar>. On desktop this renders exactly
 * like before (the hamburger button and overlay are hidden by CSS above
 * the tablet breakpoint). On mobile it turns the sidebar into a slide-in
 * drawer that's opened with a hamburger button and closed by tapping the
 * overlay, pressing Escape, or navigating to a new page.
 *
 * This does not change Sidebar.jsx or its markup/classes at all — it only
 * wraps it, so every existing desktop style still applies untouched.
 */
export default function MobileSidebar({ role }) {
  const [open, setOpen] = useState(false);
  const location = useLocation();

  // Auto-close the drawer whenever the route changes (i.e. after tapping
  // a nav link), so it doesn't stay open over the new page.
  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  // Prevent the page behind the drawer from scrolling while it's open,
  // and allow closing with the Escape key for keyboard/accessibility.
  useEffect(() => {
    if (open) {
      document.body.classList.add('mobile-nav-locked');
      const onKeyDown = (e) => { if (e.key === 'Escape') setOpen(false); };
      window.addEventListener('keydown', onKeyDown);
      return () => {
        document.body.classList.remove('mobile-nav-locked');
        window.removeEventListener('keydown', onKeyDown);
      };
    }
    document.body.classList.remove('mobile-nav-locked');
    return undefined;
  }, [open]);

  return (
    <>
      <button
        type="button"
        className="mobile-nav-btn"
        aria-label={open ? 'Close navigation menu' : 'Open navigation menu'}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span />
        <span />
        <span />
      </button>

      <div
        className={`mobile-nav-overlay${open ? ' is-visible' : ''}`}
        onClick={() => setOpen(false)}
        aria-hidden="true"
      />

      <div className={`sidebar-drawer${open ? ' is-open' : ''}`}>
        <Sidebar role={role} />
      </div>
    </>
  );
}
