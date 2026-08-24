import React, { useEffect, useState } from 'react';
import { NavLink, Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { homeRouteForRole } from '../../utils/roles';
import { SCHOOL_NAME } from '../../utils/constants';

const NAV_LINKS = [
  { to: '/', label: 'Home', end: true },
  { to: '/about', label: 'About' },
  { to: '/principal-desk', label: "Principal's Desk" },
  { to: '/admission', label: 'Admission' },
  { to: '/fee', label: 'Fee' },
  { to: '/gallery', label: 'Gallery' },
  { to: '/blogs', label: 'Blog' },
  { to: '/notice', label: 'Notices' },
  { to: '/contact', label: 'Contact' },
];

export default function PublicNav() {
  const { currentUser, role } = useAuth();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => { setOpen(false); }, []);

  return (
    <header className={`pub-nav${scrolled ? ' is-scrolled' : ''}${open ? ' is-open' : ''}`}>
      <div className="pub-nav-inner">
        <Link to="/" className="pub-nav-brand" onClick={() => setOpen(false)}>
          <img src="/sparkedge-logo.svg" alt={`${SCHOOL_NAME} logo`} width="34" height="34" />
          <span>{SCHOOL_NAME}</span>
        </Link>

        <nav className={`pub-nav-links${open ? ' is-open' : ''}`}>
          {NAV_LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) => (isActive ? 'active' : '')}
              onClick={() => setOpen(false)}
            >
              {l.label}
            </NavLink>
          ))}
          <div className="pub-nav-cta-mobile">
            {currentUser ? (
              <Link to={homeRouteForRole(role)} className="pub-btn pub-btn-primary" onClick={() => setOpen(false)}>
                Go to Dashboard
              </Link>
            ) : (
              <Link to="/login" className="pub-btn pub-btn-primary" onClick={() => setOpen(false)}>
                Login
              </Link>
            )}
          </div>
        </nav>

        <div className="pub-nav-cta">
          {currentUser ? (
            <Link to={homeRouteForRole(role)} className="pub-btn pub-btn-primary">Go to Dashboard</Link>
          ) : (
            <Link to="/login" className="pub-btn pub-btn-primary">Login</Link>
          )}
        </div>

        <button
          type="button"
          className="pub-nav-burger"
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
        >
          <span /><span /><span />
        </button>
      </div>
    </header>
  );
}
