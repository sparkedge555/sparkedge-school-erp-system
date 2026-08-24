import React from 'react';

/*
 * Lightweight, dependency-free SVG icon set.
 * All icons are 1.6px stroke, currentColor, 20x20 by default so they can be
 * recolored/resized purely with CSS (font-size/color) wherever they're used.
 */
const base = {
  width: 20,
  height: 20,
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.7,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
};

const Icon = ({ children, size, ...props }) => (
  <svg {...base} width={size || base.width} height={size || base.height} {...props}>
    {children}
  </svg>
);

export const TrophyIcon = (p) => (
  <Icon {...p}><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4Z" /><path d="M7 5H4a1 1 0 0 0-1 1v1a4 4 0 0 0 4 4M17 5h3a1 1 0 0 1 1 1v1a4 4 0 0 1-4 4" /></Icon>
);
export const PhoneIcon = (p) => (
  <Icon {...p}><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.127.96.362 1.903.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.907.338 1.85.573 2.81.7A2 2 0 0 1 22 16.92z" /></Icon>
);
export const HomeIcon = (p) => (
  <Icon {...p}><path d="M3 10.5 12 3l9 7.5" /><path d="M5.5 9v10a1 1 0 0 0 1 1H9a1 1 0 0 0 1-1v-4a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v4a1 1 0 0 0 1 1h2.5a1 1 0 0 0 1-1V9" /></Icon>
);
export const DashboardIcon = (p) => (
  <Icon {...p}><rect x="3" y="3" width="7" height="9" rx="2" /><rect x="14" y="3" width="7" height="5" rx="2" /><rect x="14" y="12" width="7" height="9" rx="2" /><rect x="3" y="16" width="7" height="5" rx="2" /></Icon>
);
export const AdmissionsIcon = (p) => (
  <Icon {...p}><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M19 8v6M22 11h-6" /></Icon>
);
export const StudentsIcon = (p) => (
  <Icon {...p}><path d="M22 10 12 5 2 10l10 5 10-5Z" /><path d="M6 12v5c0 1.5 3 3 6 3s6-1.5 6-3v-5" /></Icon>
);
export const TeachersIcon = (p) => (
  <Icon {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.5-7 8-7s8 3 8 7" /><path d="M19 4l1.5 1.5L23 3" /></Icon>
);
export const FeesIcon = (p) => (
  <Icon {...p}><rect x="2" y="6" width="20" height="13" rx="2" /><path d="M2 10h20" /><path d="M6 15h4" /></Icon>
);
export const TransportIcon = (p) => (
  <Icon {...p}><path d="M3 16V7a2 2 0 0 1 2-2h11l4 4v7" /><circle cx="7.5" cy="17.5" r="1.8" /><circle cx="17.5" cy="17.5" r="1.8" /><path d="M3 16h1.7M17 5v6h4" /></Icon>
);
export const ResultsIcon = (p) => (
  <Icon {...p}><path d="M9 2h6l3 4v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V6l3-4Z" /><path d="M9 13l2 2 4-4" /></Icon>
);
export const AnnouncementsIcon = (p) => (
  <Icon {...p}><path d="M3 11v2a2 2 0 0 0 2 2h1l3 5v-5h2l6 4V6l-6 4H9V6l-3 5H5a2 2 0 0 0-2 2Z" transform="scale(0.9) translate(1,1)" /></Icon>
);
export const CertificatesIcon = (p) => (
  <Icon {...p}><circle cx="12" cy="8" r="6" /><path d="M9 13.5 7 22l5-3 5 3-2-8.5" /></Icon>
);
export const SettingsIcon = (p) => (
  <Icon {...p}><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.6V21a2 2 0 1 1-4 0v-.2a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.6-1H3a2 2 0 1 1 0-4h.2a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.6V3a2 2 0 1 1 4 0v.2a1.7 1.7 0 0 0 1 1.6 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.6 1H21a2 2 0 1 1 0 4h-.2a1.7 1.7 0 0 0-1.6 1Z" /></Icon>
);
export const ClassesIcon = (p) => (
  <Icon {...p}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" /><path d="M9 7h7" /></Icon>
);
export const GuideIcon = (p) => (
  <Icon {...p}><circle cx="12" cy="12" r="10" /><path d="M12 16v.01" /><path d="M9.5 9a2.5 2.5 0 1 1 3.9 2.1c-.8.55-1.4 1-1.4 1.9" /></Icon>
);
export const LogoutIcon = (p) => (
  <Icon {...p}><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="M16 17l5-5-5-5" /><path d="M21 12H9" /></Icon>
);
export const PlusIcon = (p) => (
  <Icon {...p}><path d="M12 5v14M5 12h14" /></Icon>
);
export const EditIcon = (p) => (
  <Icon {...p}><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></Icon>
);
export const TrashIcon = (p) => (
  <Icon {...p}><path d="M3 6h18" /><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" /><path d="M10 11v6M14 11v6" /></Icon>
);
export const DownloadIcon = (p) => (
  <Icon {...p}><path d="M12 3v12" /><path d="M7 10l5 5 5-5" /><path d="M5 21h14" /></Icon>
);
export const PublishIcon = (p) => (
  <Icon {...p}><path d="M12 19V5" /><path d="M6 11l6-6 6 6" /><path d="M5 21h14" /></Icon>
);
export const CheckCircleIcon = (p) => (
  <Icon {...p}><circle cx="12" cy="12" r="10" /><path d="M8 12.5l2.5 2.5L16 9" /></Icon>
);
export const LockIcon = (p) => (
  <Icon {...p}><rect x="4" y="10" width="16" height="10" rx="2" /><path d="M8 10V7a4 4 0 0 1 8 0v3" /></Icon>
);
export const UserIcon = (p) => (
  <Icon {...p}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 4-7 8-7s8 3 8 7" /></Icon>
);
export const BookIcon = (p) => (
  <Icon {...p}><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V4a1 1 0 0 0-1-1H6.5A2.5 2.5 0 0 0 4 5.5v14Z" /><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" /></Icon>
);
export const SparkIcon = (p) => (
  <Icon {...p}><path d="M12 2l1.8 5.6L19.5 9l-5.7 1.4L12 16l-1.8-5.6L4.5 9l5.7-1.4L12 2Z" /><path d="M19 15l.8 2.3L22 18l-2.2.7L19 21l-.8-2.3L16 18l2.2-.7L19 15Z" /></Icon>
);
export const ChevronRightIcon = (p) => (
  <Icon {...p}><path d="M9 6l6 6-6 6" /></Icon>
);
export const AlertIcon = (p) => (
  <Icon {...p}><path d="M12 9v4" /><path d="M12 17h.01" /><path d="M10.3 3.9 1.8 18a1.8 1.8 0 0 0 1.5 2.7h17.4a1.8 1.8 0 0 0 1.5-2.7L13.7 3.9a1.8 1.8 0 0 0-3.4 0Z" /></Icon>
);
export const CalendarIcon = (p) => (
  <Icon {...p}><rect x="3" y="4" width="18" height="18" rx="2" /><path d="M16 2v4M8 2v4M3 10h18" /></Icon>
);
export const ClipboardCheckIcon = (p) => (
  <Icon {...p}><rect x="6" y="4" width="12" height="17" rx="2" /><path d="M9 4V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1" /><path d="M9 13l2 2 4-4" /></Icon>
);
export const SearchIcon = (p) => (
  <Icon {...p}><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3" /></Icon>
);
export const MailIcon = (p) => (
  <Icon {...p}><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></Icon>
);
export const ShieldIcon = (p) => (
  <Icon {...p}><path d="M12 2 4 5v6c0 5 3.4 8.7 8 11 4.6-2.3 8-6 8-11V5l-8-3Z" /><path d="M9 12l2 2 4-4" /></Icon>
);
export const FolderDownloadIcon = (p) => (
  <Icon {...p}><path d="M3 8a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Z" /><path d="M12 10v6M9.5 13.5 12 16l2.5-2.5" /></Icon>
);
export const GalleryIcon = (p) => (
  <Icon {...p}><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.8" /><path d="m21 15-5-5-9 9" /></Icon>
);
export const LinkIcon = (p) => (
  <Icon {...p}><path d="M9 15 15 9" /><path d="M10.5 6.5 12 5a3.5 3.5 0 0 1 5 5l-1.5 1.5" /><path d="M13.5 17.5 12 19a3.5 3.5 0 0 1-5-5l1.5-1.5" /></Icon>
);
export const ProfileIcon = UserIcon;
export const NoticeIcon = AnnouncementsIcon;
export const FilterIcon = (p) => (
  <Icon {...p}><path d="M4 5h16M7 12h10M10 19h4" /></Icon>
);
export const XIcon = (p) => (
  <Icon {...p}><path d="M18 6 6 18M6 6l12 12" /></Icon>
);
export const TrendUpIcon = (p) => (
  <Icon {...p}><path d="M3 17l6-6 4 4 8-8" /><path d="M15 7h6v6" /></Icon>
);
export const ActivityIcon = (p) => (
  <Icon {...p}><path d="M22 12h-4l-3 9L9 3l-3 9H2" /></Icon>
);
export const PieChartIcon = (p) => (
  <Icon {...p}><path d="M21.21 15.89A10 10 0 1 1 8 2.83" /><path d="M22 12A10 10 0 0 0 12 2v10z" /></Icon>
);

/* ---------------- Social media (footer) ---------------- */
// These use `fill="currentColor"` glyphs (rather than the stroke style
// above) since brand marks read better solid at small footer-icon sizes.
const SocialIcon = ({ children, size, ...props }) => (
  <svg width={size || 18} height={size || 18} viewBox="0 0 24 24" fill="currentColor" {...props}>
    {children}
  </svg>
);
export const FacebookIcon = (p) => (
  <SocialIcon {...p}><path d="M22 12.06C22 6.5 17.52 2 12 2S2 6.5 2 12.06c0 5 3.66 9.15 8.44 9.94v-7.03H7.9v-2.91h2.54V9.85c0-2.5 1.49-3.89 3.77-3.89 1.09 0 2.23.2 2.23.2v2.45h-1.26c-1.24 0-1.63.77-1.63 1.56v1.88h2.78l-.44 2.91h-2.34V22c4.78-.79 8.44-4.94 8.44-9.94Z" /></SocialIcon>
);
export const InstagramIcon = (p) => (
  <SocialIcon {...p}><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.204-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.069-4.85.069-3.204 0-3.584-.011-4.849-.069-3.26-.149-4.771-1.699-4.919-4.919-.058-1.265-.07-1.645-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.058 1.645-.07 4.849-.07ZM12 0C8.741 0 8.332.014 7.052.072 2.695.272.273 2.69.073 7.052.014 8.332 0 8.741 0 12s.014 3.668.072 4.948c.2 4.358 2.618 6.78 6.98 6.98C8.332 23.986 8.741 24 12 24s3.668-.014 4.948-.072c4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0Zm0 5.838a6.162 6.162 0 1 0 0 12.324 6.162 6.162 0 0 0 0-12.324ZM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm6.406-11.845a1.44 1.44 0 1 0 0 2.881 1.44 1.44 0 0 0 0-2.881Z" /></SocialIcon>
);
export const TwitterIcon = (p) => (
  <SocialIcon {...p}><path d="M18.9 2h3.3l-7.2 8.2L23.5 22h-6.6l-5.2-6.8L5.7 22H2.4l7.7-8.8L1.5 2h6.8l4.7 6.2Zm-1.2 18h1.8L7.3 3.9H5.4Z" /></SocialIcon>
);
export const YoutubeIcon = (p) => (
  <SocialIcon {...p}><path d="M23.5 6.6a3 3 0 0 0-2.1-2.1C19.6 4 12 4 12 4s-7.6 0-9.4.5A3 3 0 0 0 .5 6.6 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.4 3 3 0 0 0 2.1 2.1C4.4 20 12 20 12 20s7.6 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.4ZM9.6 15.5v-7l6.3 3.5Z" /></SocialIcon>
);
export const LinkedinIcon = (p) => (
  <SocialIcon {...p}><path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.34V9h3.42v1.56h.05c.48-.9 1.64-1.85 3.38-1.85 3.6 0 4.27 2.37 4.27 5.46ZM5.34 7.43a2.07 2.07 0 1 1 0-4.13 2.07 2.07 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56Z" /></SocialIcon>
);
export const WhatsappIcon = (p) => (
  <SocialIcon {...p}><path d="M17.5 14.4c-.3-.15-1.73-.85-2-.95-.27-.1-.46-.15-.66.15-.2.3-.75.95-.92 1.14-.17.2-.34.22-.63.07-.3-.15-1.24-.46-2.36-1.46-.87-.78-1.46-1.73-1.63-2.03-.17-.3-.02-.46.13-.6.13-.14.3-.35.44-.53.15-.17.2-.3.3-.5.1-.2.05-.37-.02-.52-.08-.15-.66-1.6-.9-2.18-.24-.58-.48-.5-.66-.5h-.56c-.2 0-.52.07-.79.37-.27.3-1.04 1.02-1.04 2.47 0 1.46 1.06 2.87 1.21 3.07.15.2 2.1 3.2 5.08 4.5.71.3 1.26.49 1.7.63.71.22 1.36.19 1.87.12.57-.09 1.73-.71 1.98-1.4.24-.68.24-1.27.17-1.4-.07-.13-.27-.2-.57-.35ZM12.02 22a9.9 9.9 0 0 1-5.05-1.38l-.36-.22-3.75.98 1-3.65-.24-.38A9.94 9.94 0 1 1 22 12a9.9 9.9 0 0 1-9.98 10Z" /></SocialIcon>
);

const SOCIAL_ICON_MAP = {
  facebook: FacebookIcon,
  instagram: InstagramIcon,
  twitter: TwitterIcon,
  youtube: YoutubeIcon,
  linkedin: LinkedinIcon,
  whatsapp: WhatsappIcon,
};
export function socialIconFor(key) {
  return SOCIAL_ICON_MAP[key] || null;
}

export default {
  DashboardIcon, AdmissionsIcon, StudentsIcon, TeachersIcon, FeesIcon, TransportIcon,
  ResultsIcon, AnnouncementsIcon, CertificatesIcon, SettingsIcon, ClassesIcon, GuideIcon,
  LogoutIcon, PlusIcon, EditIcon, TrashIcon, DownloadIcon, PublishIcon, CheckCircleIcon,
  LockIcon, UserIcon, BookIcon, SparkIcon, ChevronRightIcon, AlertIcon, CalendarIcon,
  ClipboardCheckIcon, SearchIcon, MailIcon, ShieldIcon, FolderDownloadIcon, HomeIcon, PhoneIcon,
  TrophyIcon, FacebookIcon, InstagramIcon, TwitterIcon, YoutubeIcon, LinkedinIcon, WhatsappIcon,
  GalleryIcon, LinkIcon,
};
