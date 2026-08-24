import React from 'react';
import { NavLink } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  DashboardIcon, AdmissionsIcon, StudentsIcon, TeachersIcon, FeesIcon, TransportIcon,
  ResultsIcon, AnnouncementsIcon, CertificatesIcon, SettingsIcon, ClassesIcon, GuideIcon,
  SparkIcon, ShieldIcon, FolderDownloadIcon, ClipboardCheckIcon, MailIcon, BookIcon, GalleryIcon,
} from './icons/Icons';
import SparkEdgeBadge from './SparkEdgeBadge';
const LINKS = {
  owner: [
    { to: '/owner/dashboard', label: 'Dashboard', icon: DashboardIcon },
    { to: '/owner/admissions', label: 'Admissions', icon: AdmissionsIcon, permission: 'MANAGE_ADMISSIONS' },
    { to: '/owner/students', label: 'Students', icon: StudentsIcon, permission: 'MANAGE_STUDENTS' },
    { to: '/owner/teachers', label: 'Teachers', icon: TeachersIcon, permission: 'MANAGE_TEACHERS' },
    { to: '/owner/classes', label: 'Classes & Subjects', icon: ClassesIcon, permission: 'MANAGE_CLASSES' },
    { to: '/owner/attendance', label: 'Attendance', icon: ClipboardCheckIcon },
    { to: '/owner/fees', label: 'Fee Management', icon: FeesIcon, permission: 'MANAGE_FEES' },
    { to: '/owner/transport', label: 'Transport', icon: TransportIcon, permission: 'MANAGE_TRANSPORT' },
    { to: '/owner/results', label: 'Results & Marksheets', icon: ResultsIcon },
    { to: '/owner/announcements', label: 'Announcements', icon: AnnouncementsIcon, permission: 'MANAGE_ANNOUNCEMENTS' },
    { to: '/owner/messages', label: 'Messages', icon: MailIcon },
    { to: '/owner/blogs', label: 'Blog Posts', icon: BookIcon, permission: 'MANAGE_BLOG' },
    { to: '/owner/gallery', label: 'Gallery', icon: GalleryIcon, permission: 'MANAGE_GALLERY' },
    { to: '/owner/certificates', label: 'Certificates', icon: CertificatesIcon, permission: 'ISSUE_CERTIFICATES' },
    { to: '/owner/downloads', label: 'Downloads & Reports', icon: FolderDownloadIcon, permission: 'DOWNLOAD_REPORTS' },
    { to: '/owner/permissions', label: 'Staff Permissions', icon: ShieldIcon, ownerOnly: true },
    { to: '/owner/settings', label: 'Settings', icon: SettingsIcon },
  ],
  teacher: [
    { to: '/teacher/dashboard', label: 'Dashboard', icon: DashboardIcon },
    { to: '/teacher/classes', label: 'My Classes', icon: ClassesIcon },
    { to: '/teacher/attendance', label: 'Attendance', icon: StudentsIcon },
    { to: '/teacher/results', label: 'Results & Marksheets', icon: ResultsIcon, permission: 'ENTER_RESULTS' },
    { to: '/teacher/announcements', label: 'Announcements', icon: AnnouncementsIcon, permission: 'MANAGE_ANNOUNCEMENTS' },
    // Off by default for teachers — only shows up once the owner grants
    // "Issue certificates" for this specific account from Staff Permissions.
    { to: '/teacher/certificates', label: 'Certificates', icon: CertificatesIcon, permission: 'ISSUE_CERTIFICATES' },
    { to: '/teacher/messages', label: 'Messages', icon: MailIcon },
    // Everything below is OFF by default for a teacher — each only shows up
    // once the owner grants that specific permission for this account from
    // Staff Permissions (same override mechanism as the items above). These
    // reuse the same pages the owner/admin panel uses, and each page
    // self-gates on the matching permission too, so this link is purely a
    // convenience — the underlying page (and every Firestore/server write
    // it makes) is protected either way.
    { to: '/teacher/admissions', label: 'Admissions', icon: AdmissionsIcon, permission: 'MANAGE_ADMISSIONS' },
    { to: '/teacher/students', label: 'Students', icon: StudentsIcon, permission: 'MANAGE_STUDENTS' },
    { to: '/teacher/manage-teachers', label: 'Teachers', icon: TeachersIcon, permission: 'MANAGE_TEACHERS' },
    { to: '/teacher/manage-classes', label: 'Classes & Subjects', icon: ClassesIcon, permission: 'MANAGE_CLASSES' },
    { to: '/teacher/exams', label: 'Manage Exams', icon: ResultsIcon, permission: 'MANAGE_EXAMS' },
    { to: '/teacher/fees', label: 'Fee Management', icon: FeesIcon, permission: 'MANAGE_FEES' },
    { to: '/teacher/transport', label: 'Transport', icon: TransportIcon, permission: 'MANAGE_TRANSPORT' },
    { to: '/teacher/downloads', label: 'Downloads & Reports', icon: FolderDownloadIcon, permission: 'DOWNLOAD_REPORTS' },
  ],
  student: [
    { to: '/student/dashboard', label: 'Dashboard', icon: DashboardIcon },
    { to: '/student/profile', label: 'My Profile', icon: StudentsIcon },
    { to: '/student/fees', label: 'Fee Status & Pay', icon: FeesIcon },
    { to: '/student/results', label: 'Results & Marksheet', icon: ResultsIcon },
    { to: '/student/certificates', label: 'My Certificates', icon: CertificatesIcon },
    { to: '/student/transport', label: 'Transport', icon: TransportIcon },
    { to: '/student/notices', label: 'Notices', icon: AnnouncementsIcon },
    { to: '/student/messages', label: 'Message the School', icon: MailIcon },
  ],
};

export default function Sidebar({ role }) {
  const { role: actualRole, hasPermission } = useAuth();
  const links = (LINKS[role] || []).filter((link) => {
    if (link.ownerOnly && actualRole !== 'owner') return false;
    if (link.permission && !hasPermission(link.permission)) return false;
    return true;
  });
  const guidePath = `/${role}/guide`;

  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <img src="/sparkedge-logo.svg" alt="SparkEdge logo" className="brand-mark" width="34" height="34" />
        <div className="brand-text">
          <strong>School ERP</strong>
          <span>Powered by SparkEdge</span>
        </div>
      </div>

      <div className="sidebar-section-label">Menu</div>
      <nav>
        {links.map((link) => (
          <NavLink
            key={link.to}
            to={link.to}
            className={({ isActive }) => (isActive ? 'active' : '')}
          >
            <link.icon size={17} />
            {link.label}
          </NavLink>
        ))}

        <div className="sidebar-section-label">Help</div>
        <NavLink
          to={guidePath}
          className={({ isActive }) => `guide-link ${isActive ? 'active' : ''}`}
        >
          <GuideIcon size={17} />
          How to use this ERP
        </NavLink>
      </nav>

      <div className="sidebar-footer">
        <div className="sparkedge-badge">
          <SparkIcon size={14} />
          <span>ERP powered by <SparkEdgeBadge /></span>
        </div>
      </div>
    </aside>
  );
}
