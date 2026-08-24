import React from 'react';

/* Hand-drawn-style, dependency-free SVG illustrations for the public
   marketing site. Each uses its own gradient ids (suffixed) so multiple
   instances on one page never collide. */

export function HeroIllustration(props) {
  return (
    <svg viewBox="0 0 560 460" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <defs>
        <linearGradient id="heroGrad1" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7c6cff" />
          <stop offset="100%" stopColor="#4a3fd6" />
        </linearGradient>
        <linearGradient id="heroGrad2" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffb84d" />
          <stop offset="100%" stopColor="#ff8f5e" />
        </linearGradient>
        <linearGradient id="heroGrad3" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#0ea5c4" />
        </linearGradient>
      </defs>

      <circle cx="290" cy="230" r="200" fill="url(#heroGrad1)" opacity="0.08" />

      {/* Book / building base */}
      <rect x="120" y="230" width="320" height="150" rx="14" fill="url(#heroGrad1)" opacity="0.12" />
      <rect x="150" y="180" width="260" height="200" rx="16" fill="#ffffff" stroke="#e6e3fb" strokeWidth="2" />
      <rect x="150" y="180" width="260" height="46" rx="16" fill="url(#heroGrad1)" />
      <rect x="175" y="240" width="90" height="12" rx="6" fill="#e6e3fb" />
      <rect x="175" y="264" width="140" height="12" rx="6" fill="#e6e3fb" />
      <rect x="175" y="288" width="110" height="12" rx="6" fill="#e6e3fb" />

      {/* graduation cap */}
      <g transform="translate(300 90)">
        <path d="M60 0 120 24 60 48 0 24Z" fill="url(#heroGrad2)" />
        <path d="M30 32v26c0 8 13 16 30 16s30-8 30-16V32" stroke="#ff8f5e" strokeWidth="4" fill="none" strokeLinecap="round" />
        <circle cx="112" cy="30" r="4" fill="#ff8f5e" />
        <path d="M112 30v34" stroke="#ff8f5e" strokeWidth="3" strokeLinecap="round" />
      </g>

      {/* floating chart card */}
      <g transform="translate(60 300)">
        <rect width="120" height="90" rx="14" fill="#ffffff" stroke="#e6e3fb" strokeWidth="2" />
        <rect x="16" y="52" width="14" height="24" rx="3" fill="url(#heroGrad3)" />
        <rect x="38" y="38" width="14" height="38" rx="3" fill="url(#heroGrad1)" />
        <rect x="60" y="26" width="14" height="50" rx="3" fill="url(#heroGrad2)" />
        <rect x="82" y="44" width="14" height="32" rx="3" fill="url(#heroGrad3)" />
      </g>

      {/* pencil */}
      <g transform="translate(420 300) rotate(35)">
        <rect width="16" height="90" rx="6" fill="url(#heroGrad2)" />
        <path d="M0 90h16l-8 16Z" fill="#5c6480" />
      </g>

      <circle cx="470" cy="140" r="10" fill="url(#heroGrad3)" opacity="0.7" />
      <circle cx="90" cy="120" r="7" fill="url(#heroGrad2)" opacity="0.7" />
      <circle cx="440" cy="380" r="6" fill="url(#heroGrad1)" opacity="0.6" />
    </svg>
  );
}

export function AdmissionIllustration(props) {
  return (
    <svg viewBox="0 0 400 320" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <defs>
        <linearGradient id="admGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7c6cff" />
          <stop offset="100%" stopColor="#22d3ee" />
        </linearGradient>
      </defs>
      <rect x="60" y="40" width="280" height="240" rx="18" fill="#ffffff" stroke="#e6e3fb" strokeWidth="2" />
      <rect x="86" y="70" width="140" height="16" rx="8" fill="url(#admGrad)" opacity="0.85" />
      <rect x="86" y="102" width="228" height="10" rx="5" fill="#eceafd" />
      <rect x="86" y="122" width="200" height="10" rx="5" fill="#eceafd" />
      <rect x="86" y="142" width="216" height="10" rx="5" fill="#eceafd" />
      <rect x="86" y="176" width="100" height="34" rx="8" fill="#f4f2ff" stroke="#d9d4fb" strokeWidth="1.5" />
      <rect x="196" y="176" width="118" height="34" rx="8" fill="url(#admGrad)" />
      <circle cx="255" cy="193" r="3" fill="#fff" />
      <path d="M244 193h20" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="320" cy="60" r="26" fill="#ffb84d" opacity="0.9" />
      <path d="M310 60l7 7 13-14" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ContactIllustration(props) {
  return (
    <svg viewBox="0 0 400 320" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <defs>
        <linearGradient id="ctGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#22d3ee" />
          <stop offset="100%" stopColor="#7c6cff" />
        </linearGradient>
      </defs>
      <rect x="70" y="60" width="260" height="180" rx="20" fill="#ffffff" stroke="#e6e3fb" strokeWidth="2" />
      <path d="M70 78l130 90 130-90" stroke="url(#ctGrad)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <circle cx="90" cy="250" r="18" fill="#ffb84d" opacity="0.9" />
      <circle cx="320" cy="255" r="12" fill="#22d3ee" opacity="0.8" />
      <circle cx="60" cy="150" r="8" fill="#7c6cff" opacity="0.6" />
    </svg>
  );
}

export function NotFoundIllustration(props) {
  return (
    <svg viewBox="0 0 400 260" fill="none" xmlns="http://www.w3.org/2000/svg" {...props}>
      <defs>
        <linearGradient id="nfGrad" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#7c6cff" />
          <stop offset="100%" stopColor="#ff8f5e" />
        </linearGradient>
      </defs>
      <text x="200" y="150" textAnchor="middle" fontFamily="Sora, sans-serif" fontWeight="800" fontSize="110" fill="url(#nfGrad)" opacity="0.9">404</text>
      <circle cx="60" cy="60" r="8" fill="#22d3ee" opacity="0.7" />
      <circle cx="340" cy="200" r="10" fill="#ffb84d" opacity="0.7" />
    </svg>
  );
}
